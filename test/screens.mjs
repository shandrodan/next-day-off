// Renders every state to screenshots/mock/<state>-front.png and -back.png (mockbar, no device needed).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createBar } from "../../../tools/mockbar/index.mjs";
import { fixtureNet, HOLIDAYS_US, LW_BRIDGE, TODAY_KEY } from "./fixtures.mjs";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(APP_DIR, "screenshots", "mock");
const START = Date.parse("2026-12-06T12:00:00Z");
fs.mkdirSync(OUT_DIR, { recursive: true });

function save(bar, name) {
  bar.screenshot("front", path.join(OUT_DIR, `${name}-front.png`), { scale: 8 });
  bar.screenshot("back", path.join(OUT_DIR, `${name}-back.png`), { scale: 4 });
  console.log(`wrote ${name}`);
}

async function run(name, net, steps = async () => {}) {
  const fake = fixtureNet(net);
  const bar = createBar({ startTime: START, appDir: APP_DIR, net: fake.handler });
  await bar.start();
  await steps(bar);
  await bar.flush();
  save(bar, name);
  await bar.press("back");
  await bar.flush();
}

// Full lists (five or more upcoming), so the back screen shows every row.
const XMAS = { holidays: [[TODAY_KEY, "Christmas Day", true], ...HOLIDAYS_US.slice(1)] };
const LONG = { holidays: [["2026-12-07", "Restoration of the Independence Day Festival Holiday", true], ...HOLIDAYS_US] };

await run("01-holiday-resting", {});
await run("02-tomorrow", { holidays: [["2026-12-07", "Boxing Day", true], ...HOLIDAYS_US] });
await run("03-long-weekend", {}, async (bar) => bar.press("ok"));
await run("04-today-confetti", XMAS, async (bar) => bar.advance(600));
await run("05-today-resting", XMAS, async (bar) => bar.advance(2_100));
await run("06-offline-no-cache", { fail: true });
await run("06b-offline-long-weekend", { fail: true }, async (bar) => bar.press("ok"));
await run("07-long-name-scroll", LONG, async (bar) => bar.advance(2_400));
await run("08-long-name-scroll-later", LONG, async (bar) => bar.advance(4_800));
await run("09-bridge-hint-back", { lw: { 2026: [], 2027: LW_BRIDGE } });
await run("10-wheel-second", {}, async (bar) => bar.up());
