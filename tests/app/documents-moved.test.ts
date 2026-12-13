// Licensed under the GNU General Public License v2 or later. See LICENSE.
// An open document follows its file, and its linked files can follow it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProject, type Project } from "../../source/engine";
import { followedLinks, PlotDocument } from "../../source/app/plot-document";

const linked = (): Project => {
  const project = emptyProject();
  project.images.push({ id: "i", path: "/a/images/one.png", file: "one.png" } as Project["images"][number]);
  return project;
};

test("a renamed or moved document takes its new path and name and stays saved", () => {
  const doc = new PlotDocument("old.pfg", "/a/old.pfg", linked());
  doc.moved("/b/new.pfg");
  assert.deepEqual([doc.path, doc.name, doc.dirty, doc.project.images[0].path], ["/b/new.pfg", "new.pfg", false, "/a/images/one.png"]);
});

test("a deleted document keeps its name and is unsaved", () => {
  const doc = new PlotDocument("old.pfg", "/a/old.pfg", linked());
  doc.moved(null);
  assert.deepEqual([doc.path, doc.name, doc.dirty], [null, "old.pfg", true]);
});

test("relinked files are changed in the undo steps too, without a change to save", () => {
  const doc = new PlotDocument("old.pfg", "/a/old.pfg", linked());
  doc.edit((project) => { project.images[0].file = "two.png"; });
  doc.markSaved("/a/old.pfg");
  doc.relink(new Map([["/a/images/one.png", "/b/images/one.png"]]));
  assert.equal(doc.dirty, false);
  doc.undo();
  assert.equal(doc.project.images[0].path, "/b/images/one.png");
});

test("linked files follow a document whose folder moved, not one moved alone", async () => {
  const project = linked();
  project.data.push({ id: "d", path: "/a/data/two.csv", file: "two.csv" } as Project["data"][number]);
  const readable = (...paths: string[]) => async (path: string) => paths.includes(path);
  const folder = await followedLinks(project, "/a/doc.pfg", "/b/doc.pfg", readable("/b/images/one.png", "/b/data/two.csv"));
  assert.deepEqual([...folder], [["/a/images/one.png", "/b/images/one.png"], ["/a/data/two.csv", "/b/data/two.csv"]]);
  const alone = await followedLinks(project, "/a/doc.pfg", "/b/doc.pfg", readable("/a/images/one.png", "/a/data/two.csv"));
  assert.equal(alone.size, 0);
});
