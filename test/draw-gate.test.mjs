// The draw refusal logic, as a pure module. Mockbar cannot answer localhost draws with 409, so this is the test.
import assert from "node:assert/strict";
import test from "node:test";
import { DrawGate } from "../shared/draw-gate.ts";

function recorder() {
  const lines = [];
  return {
    lines,
    log: {
      info: (m) => lines.push(["info", m]),
      error: (m) => lines.push(["error", m]),
    },
  };
}

test("409 for a while, then 200: two lines in all, a retry each refused frame, and the frame is drawn again", () => {
  const rec = recorder();
  const gate = new DrawGate("io.github.shandrodan.day-off", rec.log);
  let retries = 0;
  for (let i = 0; i < 50; i++) if (gate.settle({ ok: false, status: 409, body: "" })) retries++;
  assert.equal(retries, 50, "every refused frame asks for a retry");
  assert.equal(gate.isStale, true, "the frame is stale while the screen is busy");
  assert.equal(gate.settle({ ok: true }), false);
  assert.equal(gate.isStale, false, "the next successful draw clears the stale frame");
  assert.deepEqual(rec.lines, [
    ["info", "io.github.shandrodan.day-off: screen busy (409), waiting"],
    ["info", "io.github.shandrodan.day-off: drawing again"],
  ]);
});

test("ok draws never log and never ask for a retry", () => {
  const rec = recorder();
  const gate = new DrawGate("app", rec.log);
  for (let i = 0; i < 5; i++) assert.equal(gate.settle({ ok: true }), false);
  assert.deepEqual(rec.lines, []);
});

test("another refusal is logged once per status with its code and body, not per frame", () => {
  const rec = recorder();
  const gate = new DrawGate("app", rec.log);
  for (let i = 0; i < 20; i++) gate.settle({ ok: false, status: 400, body: '{"error":"bad"}' });
  gate.settle({ ok: false, status: 500, body: "boom" });
  assert.deepEqual(rec.lines, [
    ["error", 'app: display/draw refused: HTTP 400 {"error":"bad"}'],
    ["error", "app: display/draw refused: HTTP 500 boom"],
  ]);
});

test("network errors are logged once per message", () => {
  const rec = recorder();
  const gate = new DrawGate("app", rec.log);
  for (let i = 0; i < 10; i++) assert.equal(gate.settle({ ok: false, error: "socket error" }), true);
  assert.deepEqual(rec.lines, [["error", "app: display/draw failed: socket error"]]);
  assert.equal(gate.isStale, true);
});
