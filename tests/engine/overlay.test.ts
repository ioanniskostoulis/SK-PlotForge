// Licensed under the GNU General Public License v2 or later. See LICENSE.
// Annotations on images (OPEN-210): in pixels of the steps' result, kept over the same pixels when the steps change, saved
// and read back the same; the text labels of older documents open as texts that stand and look as they did.
import assert from "node:assert/strict";
import test from "node:test";
import {
  annotationsThrough, annotationPlace, annotationStyle, emptyProject, labelAnnotations, moveAnnotation, newProjectImage, parseProject, partAt, pictureFrame, picturePen, pictureScene, pictureTextSize, pixelPoint,
  serializeProject, turnText, type PlotAnnotation, type SceneItem, type Shape, type Step, type TextAnnotation,
} from "../../source/engine";

// Every letter half its size wide, reaching 0.7 of it up and 0.2 down.
const measure = (text: string, pt: number) => { const size = (pt * 96) / 72; return { width: text.length * size * 0.5, ascent: size * 0.7, descent: size * 0.2 }; };
const source: Shape = { widthPx: 600, heightPx: 300, channels: 1, bitDepth: 8 }, pen = picturePen(source, measure), frame = pictureFrame(source);
const text = (patch: Partial<TextAnnotation> = {}): TextAnnotation => ({ id: "a1", kind: "text", at: pixelPoint(100, 50), text: "Grain", size: null, angle: 0, colour: null, ...patch });
const arrow: PlotAnnotation = { id: "a2", kind: "arrow", from: pixelPoint(100, 50), to: pixelPoint(200, 80), style: annotationStyle("arrow") };
const crop = (x: number, y: number, width: number, height: number): Step => ({ id: "c", enabled: true, type: "crop", x, y, width, height });
const rotate = (quarterTurns: 1 | 2 | 3): Step => ({ id: "r", enabled: true, type: "rotate", quarterTurns });
const flip = (axis: "horizontal" | "vertical"): Step => ({ id: "f", enabled: true, type: "flip", axis });
const place = (item: PlotAnnotation, key: "at" | "from" | "to" = "at") => { const at = (item as unknown as Record<string, { x: { data: number }; y: { data: number } }>)[key]; return [at.x.data, at.y.data]; };
const through = (items: PlotAnnotation[], before: Step[], now: Step[]) => annotationsThrough(items, source, before, now, pen);

test("a place on an image is its pixel, y counted down, and moves by pixels", () => {
  const at = annotationPlace(pixelPoint(100, 50), frame)!;
  assert.deepEqual([at.x, at.y].map((value) => Math.round(value * 1e6) / 1e6), [100, 50]);
  const moved = moveAnnotation(arrow, 10, -20, frame);
  assert.deepEqual([place(moved, "from"), place(moved, "to")], [[110, 30], [210, 60]]);
});

test("an annotation stays over its pixel through a crop, a canvas, a turn and a flip, and comes back when they go", () => {
  const [cut] = through([arrow], [], [crop(40, 10, 300, 200)]);
  assert.deepEqual([place(cut, "from"), place(cut, "to")], [[60, 40], [160, 70]]);
  // Clockwise: (x, y) goes to (H - y, x), and a text turns with the picture.
  const [turnedText, turned] = through([text(), arrow], [], [rotate(1)]);
  assert.deepEqual(place(turned, "to"), [220, 200]);
  assert.equal((turnedText as TextAnnotation).angle, -90);
  assert.deepEqual(place(through([text()], [], [flip("horizontal")])[0]), [500, 50]);
  assert.deepEqual(place(through([text()], [], [flip("vertical")])[0]), [100, 250]);
  const canvas: Step = { id: "n", enabled: true, type: "canvas", width: 700, height: 400, x: 20, y: 30, value: 0 };
  assert.deepEqual(place(through([text()], [], [canvas])[0]), [120, 80]);
  const steps = [crop(40, 10, 300, 200), rotate(3), flip("vertical"), canvas], slanted = text({ angle: 30 });
  for (let n = 1; n <= steps.length; n++) assert.deepEqual(through(through([slanted, arrow], [], steps.slice(0, n)), steps.slice(0, n), []), [slanted, arrow], `${n} steps on and off again`);
  const off = { ...crop(40, 10, 300, 200), enabled: false };
  assert.deepEqual(place(through([text()], [off], [{ ...off, enabled: true }])[0]), [60, 40], "a step switched on");
  const items = [text()];
  assert.equal(through(items, [], [{ id: "i", enabled: true, type: "invert" }]), items, "a step that moves nothing");
});

test("a mirrored text still reads forwards, over the same pixels", () => {
  const [made] = through([text({ angle: 30 })], [], [flip("horizontal")]);
  assert.equal((made as TextAnnotation).angle, -30);
  // Held by its start, its middle is mirrored, not its start: 10 px, five letters are 25 wide, 7 up and 2 down.
  const [label] = through([text({ hold: "start" })], [], [flip("horizontal")]) as TextAnnotation[];
  assert.equal(label.hold, undefined);
  assert.deepEqual(place(label), [600 - 112.5, 47.5]);
});

test("texts and arrows are drawn in pixels: white edged in black of no colour, plain in a colour", () => {
  assert.equal(pictureTextSize({ widthPx: 1200, heightPx: 900 }), 30);
  const { items, targets } = pictureScene([text(), arrow], pen);
  const [word, ...line] = items as Extract<SceneItem, { kind: "text" | "path" }>[];
  assert.ok(word.kind === "text" && word.size === 10 && word.colour === "#ffffff" && word.edge?.colour === "#000000" && word.weight === 600);
  const edges = line.filter((item) => item.kind === "path" && item.edge);
  assert.equal(edges.length, line.length / 2, "each part of the line has its edge");
  assert.ok(line.indexOf(edges.at(-1)!) < line.findIndex((item) => item.kind === "path" && !item.edge), "under all of the line");
  assert.ok(pictureScene([{ ...arrow, style: { ...arrow.style, colour: "#ff0000" } } as PlotAnnotation, text({ colour: "#ff0000" })], pen).items.every((item) => item.kind !== "clip" && !("edge" in item && item.edge)));
  const size = { width: 600, height: 300 };
  assert.deepEqual(partAt(targets, size, 92, 50, 3), { kind: "annotation", ids: ["a1"] });
  assert.deepEqual(partAt(targets, size, 150, 65, 3), { kind: "annotation", ids: ["a2"] });
  // Beyond the picture's edge it is still there, for a crop to be taken back.
  assert.equal(pictureScene([text({ at: pixelPoint(-20, 50) })], pen).items.length, 1);
});

test("a label of an older document opens as a text at its baseline's start, and keeps its dollar signs", () => {
  const [label, price] = labelAnnotations([{ id: "label-1", x: 12.5, y: 40, text: "Grain, 1 \"a\"" }, { id: "label-2", x: 0, y: 9, text: "$5 and $6" }]);
  const [item] = pictureScene([label], pen).items;
  assert.ok(item.kind === "text");
  assert.deepEqual([item.x, Math.round(item.y * 1e6) / 1e6, item.dy, item.anchor, item.rotate, item.size], [12.5, 40, 0, "start", 0, 10]);
  assert.deepEqual(item.edge, { colour: "#000000", width: 2 });
  const [money] = pictureScene([price], pen).items;
  assert.equal(money.kind === "text" && money.runs?.map((run) => run.text).join(""), "$5 and $6");
  assert.throws(() => labelAnnotations([{ id: "label-1", x: 0, y: 0, text: "  " }]), /invalid label/);
  // Turned by its lever it stays about its middle: 9 px of ink around (12.5 + half its width, 37.5).
  const turned = turnText(label, 90, pen), box = (each: TextAnnotation) => { const target = pictureScene([each], pen).targets[0]; return "box" in target ? [target.box.x + target.box.width / 2, target.box.y + target.box.height / 2].map((value) => Math.round(value * 10)) : null; };
  assert.deepEqual(box(turned), box(label));
});

test("annotations and a density standard are saved with the image and read back the same; old labels become texts", () => {
  const project = emptyProject();
  const image = newProjectImage(project, "/data/a.png", "a.png", { format: "png", widthPx: 600, heightPx: 300, bitDepth: 8, colour: "grey", channels: 1, bytes: 10, crc32: "00000000", orientation: 1 }, 0, 0);
  image.annotations = [text({ hold: "start", size: 40 }), arrow];
  image.density = { fit: "linear", points: [{ grey: 10, od: 2 }, { grey: 200, od: 0.1 }] };
  project.images.push(image);
  const saved = serializeProject(project, "/data/a.pfg"), back = parseProject(saved, "/data/a.pfg").images[0];
  assert.deepEqual(back.annotations, image.annotations);
  assert.deepEqual(back.density, image.density);
  assert.equal(serializeProject(parseProject(saved, "/data/a.pfg"), "/data/a.pfg"), saved);
  const data = JSON.parse(saved);
  data.images[0].annotations[0].at.x = { frame: 0.5 };
  assert.throws(() => parseProject(JSON.stringify(data), "/data/a.pfg"), /annotation with an invalid position/);
  delete data.images[0].annotations;
  data.images[0].labels = [{ id: "label-1", x: 12.5, y: 40, text: "Grain" }];
  const old = parseProject(JSON.stringify(data), "/data/a.pfg").images[0].annotations!;
  assert.deepEqual(old, [text({ id: "label-1", at: pixelPoint(12.5, 40), hold: "start" })]);
  assert.throws(() => parseProject(saved.replace('"fit": "linear"', '"fit": "cubic"'), "/data/a.pfg"), /density standard/);
});
