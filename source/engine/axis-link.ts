// Licensed under the GNU General Public License v2 or later. See LICENSE.
// The link of a secondary axis to the main axis (2026-11-30): the secondary axis shows the main axis' values passed
// through a rule, such as d = 1000 / x^2 for a spacing against a wavenumber, or atomic against weight percent. The rule
// is saved as a few numbers or a formula in x alone, never as code. A link must only rise or only fall over the main
// axis, so that a value on the secondary axis names one place on the main one. It has no DOM and does not know plots.
import { parseFormula } from "./fit-expression";

/** How a secondary axis follows the main one: a power, a reciprocal, a factor and offset, a composition or a formula in x. */
export type AxisLink =
  | { kind: "power"; factor: number; exponent: number }
  | { kind: "reciprocal"; factor: number }
  | { kind: "factor-offset"; factor: number; offset: number }
  | { kind: "composition"; masses: [number, number]; to: "at" | "wt" }
  | { kind: "formula"; text: string };

/** A link laid over a main axis: its values at the two ends, and the way there and back. */
export interface LinkMap { low: number; high: number; forward: (x: number) => number; inverse: (value: number) => number }

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Read a link from the document, or say what is wrong with it. The result holds the keys of its kind and no others. */
export function parseAxisLink(raw: any): AxisLink | string {
  if (!raw || typeof raw !== "object") return "The link is not a record.";
  switch (raw.kind) {
    case "power":
      if (!finite(raw.factor) || raw.factor === 0) return "The factor of a power link must be a number other than 0.";
      if (!finite(raw.exponent) || raw.exponent === 0) return "The exponent of a power link must be a number other than 0.";
      return { kind: "power", factor: raw.factor, exponent: raw.exponent };
    case "reciprocal":
      if (!finite(raw.factor) || raw.factor === 0) return "The factor of a reciprocal link must be a number other than 0.";
      return { kind: "reciprocal", factor: raw.factor };
    case "factor-offset":
      if (!finite(raw.factor) || raw.factor === 0) return "The factor of a link must be a number other than 0.";
      if (!finite(raw.offset)) return "The offset of a link must be a number.";
      return { kind: "factor-offset", factor: raw.factor, offset: raw.offset };
    case "composition":
      if (!Array.isArray(raw.masses) || raw.masses.length !== 2 || !finite(raw.masses[0]) || !finite(raw.masses[1]) || raw.masses[0] <= 0 || raw.masses[1] <= 0)
        return "The masses of a composition link must be two numbers above 0.";
      if (raw.to !== "at" && raw.to !== "wt") return "A composition link goes to at or wt.";
      return { kind: "composition", masses: [raw.masses[0], raw.masses[1]], to: raw.to };
    case "formula": {
      if (typeof raw.text !== "string") return "The formula of a link must be text.";
      const read = parseFormula(raw.text);
      return typeof read === "string" ? read : { kind: "formula", text: raw.text };
    }
    default: return "The link has an unknown kind.";
  }
}

/** A link as the document stores it, keys in a fixed order. */
export function axisLinkRecord(link: AxisLink): Record<string, unknown> {
  switch (link.kind) {
    case "power": return { kind: link.kind, factor: link.factor, exponent: link.exponent };
    case "reciprocal": return { kind: link.kind, factor: link.factor };
    case "factor-offset": return { kind: link.kind, factor: link.factor, offset: link.offset };
    case "composition": return { kind: link.kind, masses: [link.masses[0], link.masses[1]], to: link.to };
    case "formula": return { kind: link.kind, text: link.text };
  }
}

/** The value on the secondary axis for a value on the main axis, or the message of a formula that cannot be read. */
export function axisLinkForward(link: AxisLink): ((x: number) => number) | string {
  switch (link.kind) {
    case "power": return (x) => link.factor * x ** link.exponent;
    case "reciprocal": return (x) => link.factor / x;
    case "factor-offset": return (x) => link.factor * x + link.offset;
    case "composition": {
      const [m0, m1] = link.masses;
      return link.to === "at" ? (x) => 100 * (x / m0) / (x / m0 + (100 - x) / m1) : (x) => 100 * x * m0 / (x * m0 + (100 - x) * m1);
    }
    case "formula": {
      const read = parseFormula(link.text);
      return typeof read === "string" ? read : read.evaluate;
    }
  }
}

const SAMPLES = 256;

/**
 * Lay a link over the main axis' scale. It is sampled at 257 points (evenly, or evenly in the logarithm on a log axis); it
 * must be finite there and strictly rise or strictly fall. A value of infinity at an end is allowed, as 1000 / x^2 has at 0.
 */
export function linkMap(link: AxisLink, scale: { min: number; max: number; log?: boolean }): LinkMap | string {
  const forward = axisLinkForward(link);
  if (typeof forward === "string") return forward;
  const { min, max } = scale, log = scale.log === true;
  const values: number[] = [];
  for (let i = 0; i <= SAMPLES; i++) values.push(forward(i === 0 ? min : i === SAMPLES ? max : log ? min * (max / min) ** (i / SAMPLES) : min + (max - min) * i / SAMPLES));
  const first = values[0], last = values[SAMPLES];
  if (Number.isNaN(first) || Number.isNaN(last) || values.slice(1, SAMPLES).some((value) => !Number.isFinite(value))) return "The link has no finite value over the whole main axis.";
  const used = values.filter(Number.isFinite);
  const rising = used[1] > used[0];
  for (let i = 1; i < used.length; i++) if (rising ? !(used[i] > used[i - 1]) : !(used[i] < used[i - 1])) return "The link must only rise or only fall over the main axis.";
  const low = Number.isFinite(first) ? first : rising ? -Infinity : Infinity;
  const high = Number.isFinite(last) ? last : rising ? Infinity : -Infinity;
  const middle = (a: number, b: number) => (log && a > 0 && b > 0 ? Math.sqrt(a * b) : (a + b) / 2);
  const near = (value: number, end: number) => Number.isFinite(end) && Math.abs(value - end) <= 1e-9 * Math.abs(end);
  const inverse = (value: number): number => {
    if (Number.isNaN(value)) return NaN;
    if (!Number.isFinite(value)) return value === low ? min : value === high ? max : NaN;
    if (near(value, low)) return min;
    if (near(value, high)) return max;
    if (value < Math.min(low, high) || value > Math.max(low, high)) return NaN;
    let a = min, b = max;
    for (let round = 0; round < 200; round++) {
      const mid = middle(a, b);
      if (mid === a || mid === b) break;
      if ((forward(mid) < value) === rising) a = mid; else b = mid;
    }
    return middle(a, b);
  };
  return { low, high, forward, inverse };
}

/** A number as typed, strictly: digits with a point and an exponent, a leading sign (a true minus included); null otherwise. */
export function strictNumber(text: string): number | null {
  const plain = text.trim().replace(/^−/, "-");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(plain)) return null;
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

/** The link a kind takes when it is chosen: a square for a power, 1 / x, x, copper in aluminium to atomic percent, and x. */
export function linkDefault(kind: AxisLink["kind"]): AxisLink {
  switch (kind) {
    case "power": return { kind, factor: 1, exponent: 2 };
    case "reciprocal": return { kind, factor: 1 };
    case "factor-offset": return { kind, factor: 1, offset: 0 };
    case "composition": return { kind, masses: [63.546, 26.982], to: "at" };
    case "formula": return { kind, text: "x" };
  }
}

/** The forms `plot x2link` takes, for a message. */
export const LINK_FORMS = "power <factor> <exponent>, reciprocal <factor>, factor <factor> [offset], composition <mass> <mass> at|wt, formula <text>, or none";

/** A link from typed words (`power 1000 -2`, `factor 2 1`, `formula 1000/x^2`), or the message of what is wrong with them. */
export function linkFromWords(words: readonly string[]): AxisLink | string {
  const usage = `Enter ${LINK_FORMS}.`;
  const [kind, ...rest] = words;
  const numbers = (list: readonly string[]) => { const read = list.map(strictNumber); return read.every((value) => value !== null) ? (read as number[]) : null; };
  let raw: Record<string, unknown>;
  switch (kind?.toLowerCase()) {
    case "power": {
      const values = rest.length === 2 ? numbers(rest) : null;
      if (!values) return usage;
      raw = { kind: "power", factor: values[0], exponent: values[1] };
      break;
    }
    case "reciprocal": {
      const values = rest.length === 1 ? numbers(rest) : null;
      if (!values) return usage;
      raw = { kind: "reciprocal", factor: values[0] };
      break;
    }
    case "factor": {
      const values = rest.length === 1 || rest.length === 2 ? numbers(rest) : null;
      if (!values) return usage;
      raw = { kind: "factor-offset", factor: values[0], offset: values[1] ?? 0 };
      break;
    }
    case "composition": {
      const to = rest[2]?.toLowerCase(), values = rest.length === 3 ? numbers(rest.slice(0, 2)) : null;
      if (!values || (to !== "at" && to !== "wt")) return usage;
      raw = { kind: "composition", masses: values, to };
      break;
    }
    case "formula":
      if (!rest.length) return usage;
      raw = { kind: "formula", text: rest.join(" ") };
      break;
    default: return usage;
  }
  return parseAxisLink(raw);
}

/** The numbers of a tick list typed with commas or spaces: 1 to 50 of them, or the message of what is wrong. Empty or auto gives null. */
export function tickListFromText(text: string): number[] | null | string {
  const plain = text.trim();
  if (!plain || /^auto$/i.test(plain)) return null;
  const words = plain.split(/[\s,;]+/).filter(Boolean), values = words.map(strictNumber);
  if (values.some((value) => value === null)) return `"${words[values.indexOf(null)]}" is not a number. Enter numbers separated by commas, or leave it empty for auto.`;
  if (values.length > 50) return "Enter at most 50 ticks.";
  return values as number[];
}
