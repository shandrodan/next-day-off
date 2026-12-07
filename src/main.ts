import { DrawGate, type DrawResult } from "@shared/draw-gate";
import manifest from "./appmeta/manifest.json";

/**
 * Advance widths in px of the 'small' font, for ASCII 32 to 126 (busy-lib's metrics, measured once).
 * Hard-coded instead of registerFontMaps(small): the map costs about 9 KiB of the 128 KiB heap.
 */
const SMALL_W =
  "2,2,4,6,4,5,5,2,3,3,4,4,2,3,2,3,4,3,4,4,4,4,4,4,4,4,2,3,4,4,4,4,5,5,5,5,5,5,5,5,5,2,4,5,4,6,5,5,5,5,5,5,4,5,4,6,4,4,4,3,3,3,4,4,4,4,4,4,4,4,3,4,4,2,3,4,2,6,4,4,4,4,3,4,3,4,4,6,4,4,4,4,2,4,5".split(",").map(Number);

/** Width in px of a string in the 'small' font (the name's font). */
function smallWidth(value: string): number {
  let w = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    w += c >= 32 && c <= 126 ? (SMALL_W[c - 32] ?? 4) : 4;
  }
  return w;
}

/** Advance widths in px of the 'normal' font (the front name's font), ASCII 32 to 126, from busy-lib's metrics. */
const NORMAL_W =
  "5,3,4,6,6,8,7,2,3,3,4,6,3,4,4,5,6,6,6,6,6,6,6,6,6,6,2,3,4,6,4,6,8,6,6,6,6,6,6,6,6,4,5,6,5,8,6,6,6,6,6,6,6,6,6,8,6,6,6,3,5,3,6,5,5,5,5,5,5,5,5,5,5,4,4,5,4,6,5,5,5,5,4,5,5,5,6,6,6,5,5,4,3,4,6".split(",").map(Number);

function normalWidth(value: string): number {
  let w = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    w += c >= 32 && c <= 126 ? (NORMAL_W[c - 32] ?? 5) : 5;
  }
  return w;
}

/** Advance widths of the extra_large digits and dash (busy-lib's metrics, measured once). */
const XL_WIDTH: Record<string, number> = { "0": 8, "1": 5, "2": 8, "3": 8, "4": 8, "5": 8, "6": 8, "7": 8, "8": 8, "9": 8, "-": 4 };
function bigWidth(value: string): number {
  let w = 0;
  for (const ch of value) w += XL_WIDTH[ch] ?? 8;
  return w;
}

/**
 * A display element, as the device's HTTP API takes it. busy-lib is not used: its client is most of the
 * bundle, and each KiB of code is heap on the BUSY Bar.
 */
type El = Record<string, unknown>;
const el = (o: Record<string, unknown>): El => o;

/** The device's answer to GET apps/settings: the values of this app's settings, by field id. */
type SettingsValues = Record<string, unknown>;

async function loadValues(): Promise<SettingsValues | null> {
  try {
    const res = await fetch(`http://localhost/api/apps/settings?app_id=${encodeURIComponent(APP)}`);
    if (!res.ok) throw new Error(`settings: HTTP ${res.status}`);
    const body = (await res.json()) as { values?: unknown } | null;
    return body && typeof body.values === "object" && body.values !== null ? (body.values as SettingsValues) : null;
  } catch (err) {
    report(err);
    return null;
  }
}

const APP = manifest.id;
const RETRY_MS = 2000;
/** The whole frame is resent this often while idle, so a screen taken by another app comes back. */
const HEARTBEAT_MS = 3000;
const CACHE_KEY = "next-day-off.cache.v1";
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const TICK_MS = 60_000;
const CONFETTI_STEP_MS = 300;
const CONFETTI_MS = 2000;
const SCROLL_STEP_MS = 400;
const SCROLL_PAUSE_MS = 2000;
const WHEEL_MAX = 8;
const HOLIDAYS_KEPT = 12;
const FRONT_MARGIN = 1;
const FILL_DAYS = 60; // the progress is empty this many days out (or more) and full on the day
const NUM_X = 2; // the number's left edge
const HOT_W = 3; // the bright edge of the progress, in px
const BLOOM_W = 6; // the soft glow past the edge, in px
const FILL_STEPS = 21; // shades in the fill: 22, plus 3 hot, 6 bloom and the track, fits the XPM limit of 32
const TRACK = "#000000"; // the unlit part of the front: black, LEDs off
const BACK_X = 2; // back: 2 px from the left edge
const BACK_RIGHT = 146; // back: right edge of the app area (the status bar starts at 148)
const BACK_W = BACK_RIGHT - BACK_X;

/** A progress colour: fill from lo to mid, a hot edge, a bloom past it, and the number's tint. "#RRGGBB". */
interface Palette {
  lo: string;
  mid: string;
  hot: string;
  bloom: string;
  num: string;
}

/** Ordered like the "color" settings enum. */
const PALETTES: Record<string, Palette> = {
  amber: { lo: "#100800", mid: "#7A5200", hot: "#FFC23A", bloom: "#5A3C00", num: "#FFE2A0" },
  pink: { lo: "#12060A", mid: "#8A3A58", hot: "#FFA8C8", bloom: "#5A2238", num: "#FFD6E6" },
  mandarine: { lo: "#120600", mid: "#8A3800", hot: "#FF8A2A", bloom: "#5A2400", num: "#FFD2B0" },
  pistachio: { lo: "#060C04", mid: "#4E6E2A", hot: "#C8EE8A", bloom: "#33481A", num: "#E6F8C8" },
  lavender: { lo: "#0A0712", mid: "#5A4A8A", hot: "#C8B4FF", bloom: "#3A2E5A", num: "#E6DEFF" },
  sky: { lo: "#040A12", mid: "#2A5A8A", hot: "#8ACCFF", bloom: "#1A3A5A", num: "#D6EEFF" },
};

const GREY = "#888888FF";
const WHITE = "#FFFFFFFF";
const DIVIDER = "#111111FF";
const CLEAR = "#00000000";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** Ordered like the settings enum. Nager.Date codes, all checked against AvailableCountries. */
const COUNTRIES = [
  "US", "GB", "CA", "AU", "NZ", "IE", "DE", "FR", "ES", "IT", "PT", "NL", "BE", "AT", "CH",
  "SE", "NO", "DK", "FI", "PL", "CZ", "HU", "GR", "JP", "KR", "SG", "BR", "MX", "AR", "ZA",
];

/** Long names that get a short form on the front and the back. */
const SHORT: Record<string, string> = {
  "Martin Luther King, Jr. Day": "MLK Day",
  "Washington's Birthday": "Presidents",
  "Juneteenth National Independence Day": "Juneteenth",
};

/** Pixel star for the day itself (1 = gold). */
const STAR = ["...y...", "..yyy..", "yyyyyyy", ".yyyyy.", "..yyy..", ".yy.yy.", ".y...y."];
const STAR_PIXELS: Array<[number, number]> = [];
STAR.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "y") STAR_PIXELS.push([i, j]); }));

/** Confetti pieces: start x, start y, colour. Deterministic, so the burst is the same each time. */
const CONFETTI: Array<[number, number, string]> = [
  [4, 0, "#FF4D4DFF"], [11, 3, "#FFD700FF"], [19, 1, "#3DDC84FF"], [26, 5, "#3B82F6FF"],
  [33, 2, "#FF7AD9FF"], [41, 6, "#FFD700FF"], [49, 0, "#FF4D4DFF"], [56, 4, "#3DDC84FF"],
  [63, 1, "#3B82F6FF"], [69, 7, "#FF7AD9FF"], [8, 9, "#3B82F6FF"], [30, 11, "#FF4D4DFF"],
];

type Mode = "holiday" | "long";
type Hol = [string, string]; // [YYYY-MM-DD, name]
type Lw = [string, string, number, string]; // [start, end, dayCount, bridge day or ""]

interface Cache {
  cc: string;
  h: Hol[];
  w: Lw[];
  /** Years whose long weekends are in w. */
  y: number[];
  /** Local day of the last attempt, and its time in ms. */
  a: string;
  ta: number;
}

function errMsg(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (msg !== undefined && msg !== null) return String(msg);
  }
  return String(err);
}

const report = (err: unknown): void => {
  console.error(`${APP}: ${errMsg(err)}`);
};

function pad2(n: number): string {
  return n < 10 ? "0" + n : String(n);
}

/** Local calendar date as YYYY-MM-DD. */
function dayKey(d: Date): string {
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}

/** Whole days since 1970-01-01 for a YYYY-MM-DD key: date arithmetic without the time of day. */
function dayNum(key: string): number {
  const p = key.split("-");
  return Math.round(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])) / DAY_MS);
}

/** 0 = Sunday. 1970-01-01 was a Thursday (4). */
function weekday(n: number): number {
  return (((n + 4) % 7) + 7) % 7;
}

function monDay(key: string): string {
  const p = key.split("-");
  return Number(p[2]) + " " + MON[Number(p[1]) - 1];
}

function asciiName(s: string): string {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
}

function parseHolidays(list: unknown): Hol[] {
  if (!Array.isArray(list)) throw new Error("holidays: not a list");
  const out: Hol[] = [];
  for (const item of list) {
    const o = item as { date?: unknown; name?: unknown; global?: unknown };
    if (o && o.global === true && typeof o.date === "string" && DATE_RE.test(o.date)) {
      const name = typeof o.name === "string" ? asciiName(o.name) : "";
      out.push([o.date, name || "Public holiday"]);
    }
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return out.slice(0, HOLIDAYS_KEPT);
}

function parseLongWeekends(list: unknown): Lw[] {
  if (!Array.isArray(list)) throw new Error("long weekends: not a list");
  const out: Lw[] = [];
  for (const item of list) {
    const o = item as {
      startDate?: unknown;
      endDate?: unknown;
      dayCount?: unknown;
      needBridgeDay?: unknown;
      bridgeDays?: unknown;
    };
    if (
      o &&
      typeof o.startDate === "string" &&
      typeof o.endDate === "string" &&
      DATE_RE.test(o.startDate) &&
      DATE_RE.test(o.endDate) &&
      typeof o.dayCount === "number"
    ) {
      const bridges = Array.isArray(o.bridgeDays) ? o.bridgeDays : [];
      const first = o.needBridgeDay === true && typeof bridges[0] === "string" ? String(bridges[0]) : "";
      out.push([o.startDate, o.endDate, o.dayCount, DATE_RE.test(first) ? first : ""]);
    }
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return out;
}

const CUSTOM_RE = /^\s*(\d{4}-\d{2}-\d{2})(?:\s+(.*))?$/;
const CUSTOM_SLOTS = 10;

/** The custom days from the "custom" settings group (d1..d10): "YYYY-MM-DD Name", sorted by date. */
function parseCustom(group: unknown): Hol[] {
  const g = group !== null && typeof group === "object" ? (group as Record<string, unknown>) : {};
  const out: Hol[] = [];
  for (let i = 1; i <= CUSTOM_SLOTS; i++) {
    const raw = g[`d${i}`];
    if (typeof raw !== "string") continue;
    const m = CUSTOM_RE.exec(raw);
    if (!m || !m[1]) continue;
    const name = asciiName(m[2] ?? "");
    out.push([m[1], name || "Day off"]);
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return out;
}

function parseCache(raw: string | null): Cache | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<Cache> | null;
    if (
      !o ||
      typeof o.cc !== "string" ||
      !Array.isArray(o.h) ||
      !Array.isArray(o.w) ||
      !Array.isArray(o.y) ||
      typeof o.a !== "string" ||
      typeof o.ta !== "number"
    ) {
      return null;
    }
    return o as Cache;
  } catch (err) {
    report(err);
    return null;
  }
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

/** Shortest-first list of labels that might fit; the first that fits is used. */
function nameCandidates(name: string): string[] {
  const primary = SHORT[name] ?? name;
  const out = [primary];
  if (/ Day$/.test(primary)) out.push(primary.slice(0, -4));
  return out;
}

function fits(text: string, maxW: number): boolean {
  return smallWidth(text) <= maxW;
}

/** Front name: shortened to fit, or marked for the slow scroll. */
function frontName(name: string, maxW: number): { text: string; scroll: boolean } {
  const cands = nameCandidates(name);
  for (const c of cands) {
    if (normalWidth(c) <= maxW) return { text: c, scroll: false };
  }
  return { text: cands[cands.length - 1] ?? name, scroll: true };
}

/** Back name: shortened to fit, or cut with a dot (the back never scrolls). */
function backName(name: string, maxW: number): string {
  const cands = nameCandidates(name);
  for (const c of cands) {
    if (fits(c, maxW)) return c;
  }
  let s = cands[cands.length - 1] ?? name;
  while (s.length > 1 && !fits(s + ".", maxW)) s = s.slice(0, -1);
  return s + ".";
}

function text(id: string, value: string, x: number, y: number, font: "small" | "normal" | "extra_large", color: string, z: number, display?: "back"): El {
  return el({
    id,
    type: "text",
    text: value,
    x,
    y,
    align: "top_left",
    font,
    color,
    z_index: z,
    ...(display ? { display } : {}),
  });
}

function rect(id: string, x: number, y: number, w: number, h: number, color: string, z: number, display?: "back"): El {
  return el({
    id,
    type: "rectangle",
    x,
    y,
    width: w,
    height: h,
    fill: "solid",
    fill_colors: [color],
    border_width: 0,
    z_index: z,
    ...(display ? { display } : {}),
  });
}

/** Parks an element off the screen, so a removed one leaves nothing behind. */
const parkText = (id: string, display?: "back"): El => text(id, "", -4000, -4000, "small", CLEAR, 0, display);
const parkRect = (id: string, display?: "back"): El => rect(id, -4000, -4000, 1, 1, CLEAR, 0, display);

/** "#RRGGBB" between a and b at t (0..1). */
function mix(a: string, b: string, t: number): string {
  let out = "#";
  for (let i = 1; i < 7; i += 2) {
    const va = parseInt(a.slice(i, i + 2), 16);
    const v = Math.round(va + (parseInt(b.slice(i, i + 2), 16) - va) * t).toString(16).toUpperCase();
    out += v.length < 2 ? "0" + v : v;
  }
  return out;
}

/**
 * The front's background, one colour per column: the progress fills from the left, from lo to mid, burns hot
 * at its edge, and blooms a few pixels into the dark track. fillW 0 is all track; 72 is full, with no bloom.
 */
function progressColumns(fillW: number, p: Palette): string[] {
  const cols: string[] = [];
  const body = Math.max(0, fillW - HOT_W);
  for (let x = 0; x < 72; x++) {
    if (x < body) cols.push(mix(p.lo, p.mid, Math.round((x / Math.max(1, body)) * FILL_STEPS) / FILL_STEPS));
    else if (x < fillW) cols.push(mix(p.mid, p.hot, (x - body + 1) / HOT_W));
    else if (x < fillW + BLOOM_W && fillW > 0) cols.push(mix(p.bloom, TRACK, (x - fillW) / BLOOM_W));
    else cols.push(TRACK);
  }
  return cols;
}

/** An XPM2 bitmap, 16 rows tall, whose every row is these column colours (at most 32 distinct). */
const xpmCache: Record<string, string> = {};
function columnsXpm(cols: string[]): string {
  const key = cols.join("");
  const hit = xpmCache[key];
  if (hit !== undefined) return hit;
  const chars = "0123456789abcdefghijklmnopqrstuv";
  const palette: string[] = [];
  let row = "";
  for (const c of cols) {
    let i = palette.indexOf(c);
    if (i < 0 && palette.length < chars.length) i = palette.push(c) - 1;
    row += chars[i < 0 ? chars.length - 1 : i];
  }
  const lines = ["! XPM2", `${cols.length} 16 ${palette.length} 1`];
  palette.forEach((c, i) => lines.push(`${chars[i]} c ${c}`));
  for (let y = 0; y < 16; y++) lines.push(row);
  // A frame needs two (the background and its mask); keep at most four, dropping the oldest.
  const keys = Object.keys(xpmCache);
  for (let i = 0; i < keys.length - 3; i++) delete xpmCache[keys[i] as string];
  xpmCache[key] = lines.join("\n");
  return xpmCache[key] as string;
}

function main(): void {
  let stopped = false;
  let unbind: (() => void) | null = null;
  let countMode: "calendar" | "working" = "calendar";
  let cc = "US";
  let showPublic = true;
  let palette: Palette = PALETTES.amber as Palette;
  let customs: Hol[] = [];
  let mode: Mode = "holiday";
  let sel = 0;
  let cache: Cache | null = parseCache(readStored());
  let booted = false;
  let refreshing = false;
  let refreshForced = false;

  let tickTimer: ReturnType<typeof setInterval> | null = null;
  let confettiTimer: ReturnType<typeof setTimeout> | null = null;
  let scrollTimer: ReturnType<typeof setTimeout> | null = null;
  let confettiStart = -1;
  let celebratedKey = "";
  let scrollOff = 0;
  let scrollName = "";
  let scrollW = 0;

  // One DisplayDraw in flight at a time; the newest frame replaces anything waiting.
  let sending = false;
  let pending: El[] | null = null;
  let lastFrame: El[] | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  const gate = new DrawGate(APP, { info: (m) => console.log(m), error: (m) => console.error(m) });

  function readStored(): string | null {
    try {
      return localStorage.getItem(CACHE_KEY);
    } catch (err) {
      report(err);
      return null;
    }
  }

  function saveCache(): void {
    if (!cache) return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (err) {
      report(err);
    }
  }

  function send(els: El[]): void {
    lastFrame = els;
    pending = els;
    pump();
  }

  /** Retries the last frame, while the last draw failed. */
  function scheduleRetry(): void {
    if (retryTimer !== null || stopped) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!stopped && gate.isStale && lastFrame !== null) send(lastFrame);
    }, RETRY_MS);
  }

  /** Sends the newest frame, one request at a time. Every answer goes through the draw gate (DrawGate). */
  function pump(): void {
    if (sending || pending === null || stopped) return;
    const els = pending;
    pending = null;
    sending = true;
    const done = (): void => {
      sending = false;
      pump();
    };
    fetch("http://localhost/api/display/draw", {
      method: "POST",
      body: JSON.stringify({ application_name: APP, priority: 50, elements: els }),
    })
      .then(async (res): Promise<DrawResult> => {
        if (res.ok) return { ok: true };
        return { ok: false, status: res.status, body: await res.text().catch(() => "") };
      })
      .then(
        (result) => {
          if (gate.settle(result)) scheduleRetry();
          done();
        },
        (err: unknown) => {
          if (gate.settle({ ok: false, error: errMsg(err) })) scheduleRetry();
          done();
        },
      );
  }

  /** Days from today to target: calendar days, or weekdays in [today, target) in working mode. */
  function span(today: number, target: number): number {
    if (countMode === "calendar") return target - today;
    let n = 0;
    for (let d = today; d < target; d++) {
      const wd = weekday(d);
      if (wd >= 1 && wd <= 5) n++;
    }
    return n;
  }

  function hasData(): boolean {
    return customs.length > 0 || (showPublic && cache !== null && cache.cc === cc && cache.h.length > 0);
  }

  function upcoming(today: number): Hol[] {
    const pub = showPublic && cache && cache.cc === cc ? cache.h : [];
    return pub
      .concat(customs)
      .filter((h) => dayNum(h[0]) >= today)
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      .slice(0, WHEEL_MAX);
  }

  function nextLongWeekend(today: number): Lw | null {
    if (!showPublic || !cache || cache.cc !== cc) return null;
    for (const w of cache.w) {
      if (dayNum(w[1]) >= today) return w;
    }
    return null;
  }

  interface FrontModel {
    star: boolean;
    num: string;
    /** Days to go for the progress; -1 when there is no countdown (a status line). */
    days: number;
    nameText: string;
    dots: number;
    dotSel: number;
  }

  function status(text: string): FrontModel {
    return { star: false, num: "--", days: -1, nameText: text, dots: 0, dotSel: 0 };
  }

  function frontModel(today: number): FrontModel {
    if (!showPublic && customs.length === 0) return status("No dates");
    if (!hasData()) return status(booted && !refreshing ? "Offline" : "");
    if (refreshing && refreshForced) return status("Updating");

    if (mode === "long") {
      const lw = nextLongWeekend(today);
      if (!lw) return status("No data");
      const days = span(today, dayNum(lw[0]));
      return { ...status(""), num: String(days), days, nameText: `${lw[2]}-day wknd` };
    }

    const list = upcoming(today);
    if (list.length === 0) return status("No data");
    if (sel >= list.length) sel = list.length - 1;
    const target = list[sel] as Hol;
    const dots = list.length;
    if (dayNum(target[0]) === today) {
      // The day itself: a star and the name, no number.
      return { ...status(""), star: true, days: 0, nameText: target[1] };
    }
    const days = span(today, dayNum(target[0]));
    return {
      star: false,
      num: String(days),
      days,
      nameText: target[1],
      dots,
      dotSel: sel,
    };
  }

  /**
   * Front layout: the progress fills the background from the left; the number (or star) sits on it, the name after
   * it, the wheel dots under the name. Tomorrow and the star are drawn in the palette's hot colour.
   */
  function frontElements(m: FrontModel, frame: number): { els: El[]; nameX: number; scrollW: number } {
    const els: El[] = [];
    const lit = m.days >= 0;
    let nameX: number;
    if (m.star) {
      STAR_PIXELS.forEach(([x, y], i) => els.push(rect(`st${i}`, 1 + x, 4 + y, 1, 1, palette.hot + "FF", 4)));
      for (let i = STAR_PIXELS.length; i < 25; i++) els.push(parkRect(`st${i}`));
      els.push(parkText("num"));
      nameX = 10;
    } else {
      for (let i = 0; i < 25; i++) els.push(parkRect(`st${i}`));
      const numColor = !lit ? GREY : (m.days === 1 ? palette.hot : palette.num) + "FF";
      els.push(text("num", m.num, NUM_X, 1, "extra_large", numColor, 4));
      nameX = NUM_X + bigWidth(m.num) + 4;
    }

    // The background (z 1), and a copy of its left part as the mask (z 3) that hides a scrolled name (z 2).
    const fillW = !lit ? 0 : Math.max(4, Math.round(72 * (1 - Math.min(m.days, FILL_DAYS) / FILL_DAYS)));
    const cols = progressColumns(fillW, palette);
    els.push(el({ id: "bg", type: "xpmbitmap", data: columnsXpm(cols), x: 0, y: 0, z_index: 1 }));
    els.push(el({ id: "mask", type: "xpmbitmap", data: columnsXpm(cols.slice(0, nameX)), x: 0, y: 0, z_index: 3 }));

    // The name is shortened to fit; only when it still does not fit does it scroll.
    let nameText = m.nameText;
    let scrollW = 0;
    if (m.nameText) {
      const f = frontName(m.nameText, 72 - FRONT_MARGIN - nameX);
      nameText = f.text;
      scrollW = f.scroll ? normalWidth(f.text) : 0;
    }
    if (nameText) {
      const x = scrollW > 0 ? nameX - scrollOff : nameX;
      els.push(text("name", nameText, x, 2, "normal", lit ? WHITE : GREY, 2));
    } else {
      els.push(parkText("name"));
    }

    // Wheel dots under the name: the current one white.
    for (let i = 0; i < WHEEL_MAX; i++) {
      if (i < m.dots) {
        els.push(rect(`d${i}`, nameX + i * 3, 15, 1, 1, i === m.dotSel ? WHITE : "#FFFFFF55", 4));
      } else {
        els.push(parkRect(`d${i}`));
      }
    }

    // One confetti burst (z 5), then parked.
    CONFETTI.forEach(([x0, y0, c], i) => {
      if (confettiStart >= 0) {
        els.push(rect(`cf${i}`, x0, (y0 + frame * 3 + i) % 16, 1, 1, c, 5));
      } else {
        els.push(parkRect(`cf${i}`));
      }
    });
    return { els, nameX, scrollW };
  }

  function backElements(now: Date): El[] {
    const today = dayNum(dayKey(now));
    const els: El[] = [];
    const list = upcoming(today);
    const park = (id: string): void => {
      els.push(parkText(id, "back"));
    };

    if (list.length === 0) {
      for (let i = 0; i < 5; i++) {
        park(`r${i}d`);
        park(`r${i}n`);
        park(`r${i}c`);
      }
      const msg = !showPublic && customs.length === 0 ? "Add days in the web UI" : hasData() ? "No holidays left" : booted && !refreshing ? "Offline" : "Loading";
      els.push(text("msg", msg, BACK_X, 30, "small", GREY, 0, "back"));
    } else {
      els.push(parkText("msg", "back"));
      const start = Math.max(0, Math.min(sel - 4, list.length - 5));
      // Date column: right-aligned inside one box, so 1- and 2-digit days line up.
      let dateBox = 0;
      for (let i = 0; i < 5 && start + i < list.length; i++) {
        dateBox = Math.max(dateBox, smallWidth(monDay((list[start + i] as Hol)[0])));
      }
      const nameX = BACK_X + dateBox + 5;
      for (let i = 0; i < 5; i++) {
        const idx = start + i;
        const h = list[idx];
        if (!h) {
          park(`r${i}d`);
          park(`r${i}n`);
          park(`r${i}c`);
          continue;
        }
        const color = idx === sel ? WHITE : GREY;
        const days = span(today, dayNum(h[0]));
        const dayLabel = dayNum(h[0]) === today ? "TODAY" : days === 1 ? "1 DAY" : `${days} DAYS`;
        const dayW = smallWidth(dayLabel);
        const y = i * 11;
        const date = monDay(h[0]);
        els.push(text(`r${i}d`, date, BACK_X + dateBox - smallWidth(date), y, "small", color, 0, "back"));
        const nameW = BACK_RIGHT - nameX - dayW - 4;
        els.push(text(`r${i}n`, backName(h[1], nameW), nameX, y, "small", color, 0, "back"));
        els.push(text(`r${i}c`, dayLabel, BACK_RIGHT - dayW, y, "small", color, 0, "back"));
      }
    }

    // Divider and the next long weekend with its bridge-day hint.
    const lw = nextLongWeekend(today);
    if (lw) {
      els.push(rect("div", BACK_X, 57, BACK_W, 1, DIVIDER, 0, "back"));
      const sd = Number(lw[0].slice(8, 10));
      const ed = Number(lw[1].slice(8, 10));
      const sm = MON[Number(lw[0].slice(5, 7)) - 1];
      const em = MON[Number(lw[1].slice(5, 7)) - 1];
      const range = sm === em ? `${sd}-${ed} ${sm}` : `${sd} ${sm}-${ed} ${em}`;
      let line1 = `LONG WKND ${range}`;
      if (!fits(line1, BACK_W)) line1 = range;
      els.push(text("lw1", line1, BACK_X, 61, "small", WHITE, 0, "back"));

      let line2 = `${lw[2]} DAYS OFF`;
      if (lw[3]) {
        const bd = lw[3];
        const wd = WD[weekday(dayNum(bd))];
        const take = `TAKE ${wd} ${monDay(bd)}`;
        line2 = `${take} > ${lw[2]} DAYS OFF`;
        if (!fits(line2, BACK_W)) line2 = `${take} > ${lw[2]} OFF`;
        if (!fits(line2, BACK_W)) line2 = take;
      }
      els.push(text("lw2", line2, BACK_X, 70, "small", GREY, 0, "back"));
    } else {
      els.push(parkRect("div", "back"));
      park("lw1");
      park("lw2");
    }
    return els;
  }

  /** Redraws both screens from the current state. */
  function paint(): void {
    if (stopped) return;
    const now = new Date(Date.now());
    const today = dayNum(dayKey(now));
    const m = frontModel(today);

    if (m.star && celebratedKey !== dayKey(now)) {
      celebratedKey = dayKey(now);
      confettiStart = Date.now();
      confettiStep();
      return;
    }
    const frame = confettiStart >= 0 ? Math.min(6, Math.floor((Date.now() - confettiStart) / CONFETTI_STEP_MS)) : 0;
    let front = frontElements(m, frame);
    if (front.scrollW > 0) {
      if (scrollName !== m.nameText) {
        scrollName = m.nameText;
        scrollOff = 0;
        front = frontElements(m, frame); // redo with the reset offset
      }
      scrollW = front.scrollW;
      if (scrollTimer === null) scrollTimer = setTimeout(scrollStep, SCROLL_PAUSE_MS);
    } else if (scrollTimer !== null) {
      clearTimeout(scrollTimer);
      scrollTimer = null;
      scrollOff = 0;
      scrollName = "";
    }
    send([...front.els, ...backElements(now)]);
  }

  function scrollStep(): void {
    scrollTimer = null;
    if (stopped) return;
    scrollOff += 1;
    if (scrollOff > scrollW) scrollOff = 0;
    scrollTimer = setTimeout(scrollStep, scrollOff === 0 ? SCROLL_PAUSE_MS : SCROLL_STEP_MS);
    paint();
  }

  function confettiStep(): void {
    if (stopped) return;
    if (Date.now() - confettiStart >= CONFETTI_MS) {
      confettiStart = -1;
      paint();
      return;
    }
    paint();
    confettiTimer = setTimeout(confettiStep, CONFETTI_STEP_MS);
  }

  /** One fetch round: the holidays, then the long weekends for the years that need them. */
  async function refresh(force: boolean): Promise<void> {
    if (refreshing || stopped) return;
    if (!showPublic) {
      booted = true;
      paint();
      return;
    }
    const now = Date.now();
    const today = dayKey(new Date(now));
    const current = cache && cache.cc === cc ? cache : null;
    if (!force && current) {
      if (current.h.length > 0 && current.a === today) return;
      if (current.h.length === 0 && now - current.ta < HOUR_MS) return;
    }

    refreshing = true;
    refreshForced = force;
    paint();

    const base: Cache = current ?? { cc, h: [], w: [], y: [], a: today, ta: now };
    base.a = today;
    base.ta = now;
    cache = base;
    try {
      base.h = parseHolidays(await getJson(`https://date.nager.at/api/v3/NextPublicHolidays/${cc}`));
      const todayN = dayNum(today);
      const year = Number(today.slice(0, 4));
      const years = [year];
      const december = today.slice(5, 7) === "12";
      const leftThisYear = base.w.some((w) => w[0].slice(0, 4) === String(year) && dayNum(w[1]) >= todayN);
      if (december || !leftThisYear) years.push(year + 1);
      for (const yr of years) {
        if (base.y.includes(yr)) continue;
        try {
          const list = parseLongWeekends(await getJson(`https://date.nager.at/api/v3/LongWeekend/${yr}/${cc}`));
          base.w = base.w.filter((w) => w[0].slice(0, 4) !== String(yr)).concat(list);
          base.y.push(yr);
        } catch (err) {
          report(err); // long weekends are optional: keep the holidays and try again tomorrow
        }
      }
      base.w = base.w.filter((w) => dayNum(w[1]) >= todayN).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      base.y = base.y.filter((yr) => yr >= year);
    } catch (err) {
      report(err);
    }
    if (stopped) return;
    saveCache();
    refreshing = false;
    booted = true;
    paint();
  }

  function tick(): void {
    if (stopped) return;
    void refresh(false);
    paint();
  }

  function stop(): void {
    stopped = true;
    pending = null;
    if (tickTimer !== null) clearInterval(tickTimer);
    if (retryTimer !== null) clearTimeout(retryTimer);
    if (heartbeatTimer !== null) clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    retryTimer = null;
    if (confettiTimer !== null) clearTimeout(confettiTimer);
    if (scrollTimer !== null) clearTimeout(scrollTimer);
    tickTimer = null;
    confettiTimer = null;
    scrollTimer = null;
    // Not detached from inside the handler: the unbind runs after it returns.
    setTimeout(() => unbind?.(), 0);
  }

  unbind = listen("input", (event) => {
    if (stopped) return;
    if (event.key === "back" && event.action === "short") {
      stop();
      return;
    }
    if (event.key === "ok" && event.action === "short") {
      if (!showPublic) return;
      mode = mode === "holiday" ? "long" : "holiday";
      paint();
      return;
    }
    if (event.key === "start" && event.action === "short") {
      void refresh(true);
      return;
    }
    if (event.key === "encoder" && mode === "holiday") {
      const n = upcoming(dayNum(dayKey(new Date(Date.now())))).length;
      if (n > 1) {
        sel = (sel + event.delta + n) % n;
        paint();
      }
    }
  });

  function parseSettings(values: SettingsValues | null): void {
    const v = values ?? {};
    cc = typeof v.country === "string" && COUNTRIES.includes(v.country) ? v.country : "US";
    countMode = v.count_mode === "working" ? "working" : "calendar";
    palette = PALETTES[typeof v.color === "string" ? v.color : ""] ?? (PALETTES.amber as Palette);
    showPublic = v.public_holidays !== false;
    customs = parseCustom(v.custom);
  }

  // First frame at once: "--" in the number's place while the settings and the data load.
  paint();
  tickTimer = setInterval(tick, TICK_MS);
  heartbeatTimer = setInterval(() => {
    if (!stopped && lastFrame !== null) send(lastFrame);
  }, HEARTBEAT_MS);
  void loadValues()
    .then((values) => {
      if (stopped) return;
      parseSettings(values);
      paint();
      return refresh(false);
    })
    .catch(report);
}

main();
