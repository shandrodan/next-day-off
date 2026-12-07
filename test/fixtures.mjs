// Fixtures in the shape Nager.Date returns. The fake clock starts on 6 Dec 2026 (UTC noon), a Sunday.
export const TODAY_KEY = "2026-12-06";

export const HOLIDAYS_US = [
  ["2026-12-25", "Christmas Day", true],
  ["2027-01-01", "New Year's Day", true],
  ["2027-01-18", "Martin Luther King, Jr. Day", true],
  ["2027-02-15", "Washington's Birthday", true],
  ["2027-05-31", "Memorial Day", true],
  ["2027-06-18", "Juneteenth National Independence Day", true],
  ["2027-07-05", "Independence Day (observed)", true],
  ["2027-09-06", "Labor Day", true],
  ["2027-10-11", "Columbus Day", true],
  ["2027-11-11", "Veterans Day", true],
  ["2027-11-25", "Thanksgiving Day", true],
  ["2027-12-25", "Christmas Day", true],
];

export const LW_2026 = [
  { startDate: "2026-01-01", endDate: "2026-01-04", dayCount: 4, needBridgeDay: true, bridgeDays: ["2026-01-02"] },
  { startDate: "2026-12-25", endDate: "2026-12-27", dayCount: 3, needBridgeDay: false, bridgeDays: [] },
];

/** A long weekend that needs a bridge day: Fri 9 Apr 2027 is the bridge, Mon 12 Apr the holiday weekend. */
export const LW_BRIDGE = [
  { startDate: "2027-04-08", endDate: "2027-04-12", dayCount: 5, needBridgeDay: true, bridgeDays: ["2027-04-09"] },
];

export const LW_2027 = [
  { startDate: "2027-01-01", endDate: "2027-01-03", dayCount: 3, needBridgeDay: false, bridgeDays: [] },
  { startDate: "2027-01-16", endDate: "2027-01-18", dayCount: 3, needBridgeDay: false, bridgeDays: [] },
];

/**
 * Fake network. `holidays` is a list of [date, name, global]; `fail` makes every request throw.
 * Returns { handler, calls } where calls records each request URL.
 */
export function fixtureNet(opts = {}) {
  const calls = [];
  const holidays = (opts.holidays ?? HOLIDAYS_US).map(([date, name, global]) => ({
    date,
    localName: name,
    name,
    countryCode: opts.country ?? "US",
    fixed: false,
    global,
    counties: null,
    launchYear: null,
    types: ["Public"],
  }));
  const handler = async (url, init) => {
    calls.push({ url, method: init?.method ?? "GET" });
    if (opts.fail) throw new TypeError("socket error");
    const cc = opts.country ?? "US";
    if (url === `https://date.nager.at/api/v3/NextPublicHolidays/${cc}`) {
      return { status: 200, body: JSON.stringify(holidays) };
    }
    if (url === `https://date.nager.at/api/v3/LongWeekend/2026/${cc}`) {
      return { status: 200, body: JSON.stringify(opts.lw?.[2026] ?? LW_2026) };
    }
    if (url === `https://date.nager.at/api/v3/LongWeekend/2027/${cc}`) {
      return { status: 200, body: JSON.stringify(opts.lw?.[2027] ?? LW_2027) };
    }
    return { status: 404, body: "Not found" };
  };
  return { handler, calls };
}
