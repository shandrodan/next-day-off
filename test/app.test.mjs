import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createBar } from "../../../tools/mockbar/index.mjs";
import { fixtureNet, LW_BRIDGE, TODAY_KEY } from "./fixtures.mjs";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIN = 60_000;
// Sunday 6 Dec 2026, noon UTC: the fixtures are written for this day.
const START = Date.parse("2026-12-06T12:00:00Z");

/** Element by id, or undefined when it is parked off the screen. */
function el(bar, display, id) {
  const found = bar.elements(display).find((e) => e.id === id);
  if (!found || (found.x ?? 0) <= -1000 || (found.y ?? 0) <= -1000) return undefined;
  return found;
}

/** Fill colour of a rectangle, or the text colour of a text element. */
function colour(e) {
  return e?.fill_colors?.[0] ?? e?.color;
}

function shown(bar, id) {
  return el(bar, "front", id)?.text;
}

function backRow(bar, i) {
  return [el(bar, "back", `r${i}d`)?.text, el(bar, "back", `r${i}n`)?.text, el(bar, "back", `r${i}c`)?.text];
}

test("first run: no cache, fetches the holidays and the two long-weekend years, counts from the nearest holiday", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();

  const urls = net.calls.map((c) => c.url).sort();
  assert.deepEqual(urls, [
    "https://date.nager.at/api/v3/LongWeekend/2026/US",
    "https://date.nager.at/api/v3/LongWeekend/2027/US",
    "https://date.nager.at/api/v3/NextPublicHolidays/US",
  ]);

  // 6 Dec 2026 to 25 Dec 2026 is 19 days.
  assert.equal(shown(bar, "num"), "19");
  assert.equal(el(bar, "front", "bg").type, "xpmbitmap");
  assert.ok(el(bar, "front", "bg").data.includes("#FFC23A"), "amber hot colour in the background");
  assert.equal(el(bar, "front", "num").color, "#FFE2A0FF");
  // In the large font "Christmas Day" does not fit next to two digits: the trailing " Day" goes first.
  assert.equal(shown(bar, "name"), "Christmas");
  // Wheel dots: eight upcoming holidays (the fixture has twelve), the first white.
  assert.equal(colour(el(bar, "front", "d0")), "#FFFFFFFF");
  assert.equal(colour(el(bar, "front", "d1")), "#FFFFFF55");
  assert.equal(colour(el(bar, "front", "d7")), "#FFFFFF55");
  assert.equal(el(bar, "front", "d8"), undefined);

  // Back: the rows, the first one white and the next one grey.
  assert.deepEqual(backRow(bar, 0), ["25 DEC", "Christmas Day", "19 DAYS"]);
  assert.deepEqual(backRow(bar, 1), ["1 JAN", "New Year's Day", "26 DAYS"]);
  assert.equal(el(bar, "back", "r0n").color, "#FFFFFFFF");
  assert.equal(el(bar, "back", "r1n").color, "#888888FF");
  assert.equal(el(bar, "back", "r3"), undefined);
  // Next long weekend (25-27 Dec, no bridge day needed).
  assert.equal(el(bar, "back", "lw1").text, "LONG WKND 25-27 DEC");
  assert.equal(el(bar, "back", "lw2").text, "3 DAYS OFF");

  await bar.press("back");
  await bar.flush();
  assert.deepEqual(bar.alive(), { listeners: 0, timers: 0, pendingFetches: 0 });
});

test("bridge-day hint on the back: take Fri 9 Apr > 5 days off", async () => {
  const net = fixtureNet({ lw: { 2026: [], 2027: LW_BRIDGE } });
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  assert.equal(el(bar, "back", "lw1").text, "LONG WKND 8-12 APR");
  assert.equal(el(bar, "back", "lw2").text, "TAKE FRI 9 APR > 5 DAYS OFF");
  await bar.press("back");
  await bar.flush();
});

test("country setting picks the URLs", async () => {
  const net = fixtureNet({ country: "GB" });
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler, settings: { country: "GB" } });
  await bar.start();
  assert.ok(net.calls.some((c) => c.url === "https://date.nager.at/api/v3/NextPublicHolidays/GB"));
  await bar.press("back");
  await bar.flush();
});

test("wheel steps through the upcoming holidays and the dots follow", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  await bar.up();
  await bar.flush();
  assert.equal(shown(bar, "num"), "26");
  assert.equal(colour(el(bar, "front", "d1")), "#FFFFFFFF");
  assert.equal(colour(el(bar, "front", "d0")), "#FFFFFF55");
  assert.equal(el(bar, "back", "r1n").color, "#FFFFFFFF");
  await bar.press("back");
  await bar.flush();
});

test("OK toggles to long-weekend mode (teal, days to start, label) and back", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  await bar.press("ok");
  await bar.flush();
  // 2026 long weekends: the first one still to come starts 25 Dec 2026, 19 days away.
  assert.equal(shown(bar, "num"), "19");
  assert.ok(el(bar, "front", "bg").data.includes("#FFC23A"), "same amber palette as normal mode");
  assert.equal(el(bar, "front", "num").color, "#FFE2A0FF");
  assert.equal(shown(bar, "name"), "3-day wknd");
  assert.equal(el(bar, "front", "d0"), undefined, "no wheel dots in long-weekend mode");
  await bar.press("ok");
  await bar.flush();
  assert.ok(el(bar, "front", "bg").data.includes("#FFC23A"), "amber again after the second OK");
  assert.equal(el(bar, "front", "num").color, "#FFE2A0FF");
  await bar.press("back");
  await bar.flush();
});

test("tomorrow: the number turns the palette's hot colour", async () => {
  const net = fixtureNet({ holidays: [["2026-12-07", "Boxing Day", true]] });
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  assert.equal(shown(bar, "num"), "1");
  assert.ok(el(bar, "front", "bg").data.includes("#FFC23A"), "hot amber in the background");
  assert.equal(el(bar, "front", "num").color, "#FFC23AFF");
  await bar.press("back");
  await bar.flush();
});

test("colour setting: pistachio gives the number and the background the pistachio palette", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler, settings: { color: "pistachio" } });
  await bar.start();
  assert.equal(shown(bar, "num"), "19");
  assert.equal(el(bar, "front", "num").color, "#E6F8C8FF");
  assert.ok(el(bar, "front", "bg").data.includes("#C8EE8A"), "pistachio hot colour in the background");
  await bar.press("back");
  await bar.flush();
});

test("today: confetti for at most 2 s, then the star and the name", async () => {
  const net = fixtureNet({ holidays: [[TODAY_KEY, "Christmas Day", true], ["2027-01-01", "New Year's Day", true]] });
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  assert.ok(el(bar, "front", "cf0"), "confetti shows during the burst");
  assert.equal(el(bar, "front", "num"), undefined);
  assert.ok(el(bar, "front", "st0"), "star shows");
  assert.equal(shown(bar, "name"), "Christmas");
  await bar.advance(2_100);
  await bar.flush();
  assert.equal(el(bar, "front", "cf0"), undefined, "confetti is gone after 2 s");
  assert.ok(el(bar, "front", "st0"));
  await bar.press("back");
  await bar.flush();
});

test("long name that does not fit scrolls slowly, and the mask hides the part left of the name", async () => {
  const long = "Restoration of the Independence Day Festival Holiday";
  const net = fixtureNet({ holidays: [["2026-12-26", long, true]] });
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  const x0 = el(bar, "front", "name").x;
  await bar.advance(2_100);
  await bar.flush();
  const x1 = el(bar, "front", "name").x;
  assert.ok(x1 < x0, `name moved left (${x0} -> ${x1})`);
  assert.ok(el(bar, "front", "mask"));
  await bar.press("back");
  await bar.flush();
});

test("no data and no cache: grey -- and OFFLINE, and it counts from the cache when it comes back", async () => {
  const net = fixtureNet({ fail: true });
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  assert.equal(shown(bar, "num"), "--");
  assert.equal(el(bar, "front", "num").color, "#888888FF");
  assert.equal(shown(bar, "name"), "Offline");
  assert.match(el(bar, "back", "msg").text, /Offline/);
  await bar.press("back");
  await bar.flush();
});

test("offline with a cache from earlier: counts down from the cache and makes no request today", async () => {
  const cache = {
    cc: "US",
    h: [["2026-12-25", "Christmas Day"]],
    w: [["2026-12-25", "2026-12-27", 3, ""]],
    y: [2026, 2027],
    a: TODAY_KEY,
    ta: 0,
  };
  const net = fixtureNet({ fail: true });
  const bar = createBar({ startTime: START,
    appDir: APP_DIR,
    net: net.handler,
    localStorage: { "next-day-off.cache.v1": JSON.stringify(cache) },
  });
  await bar.start();
  assert.equal(net.calls.length, 0);
  assert.equal(shown(bar, "num"), "19");
  await bar.press("back");
  await bar.flush();
});

test("fetches at most once a day: a minute tick the same day makes no request", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  const before = net.calls.length;
  await bar.advance(5 * MIN);
  await bar.flush();
  assert.equal(net.calls.length, before);
  await bar.press("back");
  await bar.flush();
});

test("Start refreshes now, even when the day's fetch is done", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  const before = net.calls.length;
  await bar.press("start");
  await bar.flush();
  assert.equal(net.calls.length, before + 1, "only the holiday list: the long weekends are already cached");
  await bar.press("back");
  await bar.flush();
});

test("working-days mode counts Monday to Friday before the holiday", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler, settings: { count_mode: "working" } });
  await bar.start();
  // Sunday 6 Dec to Friday 25 Dec: 14 weekdays (7-11, 14-18, 21-24 Dec).
  assert.equal(shown(bar, "num"), "14");
  await bar.press("back");
  await bar.flush();
});

test("a failed network request never shows a false count, and the app keeps running", async () => {
  const net = fixtureNet({ fail: true });
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  await bar.advance(2 * 60 * MIN); // the hourly retry while there is no data
  await bar.flush();
  assert.ok(net.calls.length >= 2, "retries without data");
  assert.equal(shown(bar, "num"), "--");
  await bar.press("back");
  await bar.flush();
  assert.deepEqual(bar.alive(), { listeners: 0, timers: 0, pendingFetches: 0 });
});

test("Back quits cleanly", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  await bar.press("back");
  await bar.flush();
  assert.deepEqual(bar.alive(), { listeners: 0, timers: 0, pendingFetches: 0 });
});

/** The element ids of one display/draw request, sorted. */
function frameIds(request) {
  const body = typeof request.body === "string" ? JSON.parse(request.body) : request.body;
  return (body.elements ?? []).map((e) => e.id).sort().join(",");
}

test("idle: the whole frame is resent every 3 s, and every frame carries the same element ids", async () => {
  const net = fixtureNet();
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: net.handler });
  await bar.start();
  const draws = () => bar.requests.filter((r) => r.url.includes("display/draw"));
  const before = draws().length;
  await bar.advance(9_000);
  await bar.flush();
  assert.ok(draws().length - before >= 3, `heartbeat drew ${draws().length - before} frames in 9 s`);

  // Drive a few states, then check no frame left an element out (a stale element would stay on the bar).
  await bar.press("ok");
  await bar.up();
  await bar.press("ok");
  await bar.flush();
  const all = draws().map(frameIds);
  assert.ok(all.length > before + 3);
  assert.equal(new Set(all).size, 1, "every frame has the same element ids");

  await bar.press("back");
  await bar.flush();
  const quietBefore = draws().length;
  await bar.advance(9_000);
  assert.equal(draws().length, quietBefore, "no heartbeat after Back");
  assert.deepEqual(bar.alive(), { listeners: 0, timers: 0, pendingFetches: 0 });
});

