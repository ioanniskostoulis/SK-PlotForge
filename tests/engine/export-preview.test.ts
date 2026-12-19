// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The export window's plot preview (OPEN-189): the written bytes shown as an image, the size and the resolution, and
// one object URL at a time.
import assert from "node:assert/strict";
import { resolveObjectURL } from "node:buffer";
import test from "node:test";
import { plotPreview, PreviewUrls } from "../../source/app/export-preview";

const BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
const srcOf = (preview: Awaited<ReturnType<typeof plotPreview>>): string => {
  assert.equal(preview.content.kind, "image");
  return (preview.content as { src: string }).src;
};

test("the preview's Blob holds exactly the maker's bytes, with the format's type", async () => {
  const urls = new PreviewUrls();
  const preview = await plotPreview(() => BYTES, "png", 127, 84.7, 300, urls);
  const blob = resolveObjectURL(srcOf(preview))!;
  assert.equal(blob.type, "image/png");
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), BYTES);
  assert.equal(preview.width, 127);
  assert.equal(preview.height, 84.7);
  urls.close();
});

test("PNG and JPEG keep the dpi; SVG has none", async () => {
  const urls = new PreviewUrls();
  assert.equal((await plotPreview(() => BYTES, "png", 100, 50, 300, urls)).dpi, 300);
  assert.equal((await plotPreview(async () => BYTES, "jpeg", 100, 50, 600, urls)).dpi, 600);
  const svg = await plotPreview(() => new TextEncoder().encode("<svg/>"), "svg", 100, 50, 300, urls);
  assert.equal(svg.dpi, undefined);
  assert.equal(resolveObjectURL(srcOf(svg))!.type, "image/svg+xml");
  urls.close();
});

test("a new preview revokes the previous URL, and close revokes the last", async () => {
  const urls = new PreviewUrls();
  const first = srcOf(await plotPreview(() => BYTES, "png", 10, 10, 300, urls));
  const second = srcOf(await plotPreview(() => BYTES, "png", 10, 10, 300, urls));
  assert.equal(resolveObjectURL(first), undefined);
  assert.ok(resolveObjectURL(second));
  urls.close();
  assert.equal(resolveObjectURL(second), undefined);
});

test("a maker that fails throws one sentence", async () => {
  const urls = new PreviewUrls();
  await assert.rejects(plotPreview(() => { throw new Error("The plot is too large to draw at 1200 dpi."); }, "png", 10, 10, 1200, urls), { message: "The plot is too large to draw at 1200 dpi." });
  await assert.rejects(plotPreview(() => Promise.reject("x"), "png", 10, 10, 300, urls), { message: "The plot could not be drawn." });
});
