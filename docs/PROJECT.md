# Next Day Off

A countdown to the next public holiday or long weekend in your country, as a shared morale number
for a team.

Status: MVP built, tested on mockbar and BUSY Bar Emulator (firmware 1.4.1 and 1.3.1); not yet run on a device.

Idea #10 of the catalog analysis (score 24/30), see `research/catalog-analysis/report.md`.

## Concept

- The front shows the days until the next day off, big: `3 DAYS → LONG WEEKEND`, with the holiday's
  name scrolling.
- On the day itself it celebrates: `TODAY: CHRISTMAS DAY`.
- It needs no key. The country is chosen with a setting that has a sensible default.

## Why the desk beats the phone

It's a shared number a whole team looks forward to, and nobody has to look it up.

## Catalog gap (evidence)

No catalog app covers public holidays (searched 2026-12-05 across 307 apps). `dev.luiswo.tminus` (#117)
and the advent apps count down to dates you type in.

## Data source

Nager.Date, no key. All three endpoints below returned HTTP 200 on 2026-12-06:

| Use | URL | Size |
| --- | --- | --- |
| Next holidays, next 365 days | `https://date.nager.at/api/v3/NextPublicHolidays/{CC}` | about 2.5-3.6 KB |
| Long weekends for a year | `https://date.nager.at/api/v3/LongWeekend/{year}/{CC}` | about 0.6 KB |
| Country list | `https://date.nager.at/api/v3/AvailableCountries` | about 8 KB (only needed when building the enum) |

Each holiday has `date`, `localName`, `name`, `global` and `counties`. Holidays where `global` is
`false` apply only to some regions (for example Scotland or a US state), so the MVP shows only
`global: true` holidays.

A long weekend has `startDate`, `endDate`, `dayCount`, `needBridgeDay` and `bridgeDays`. A bridge
day is a working day you'd take off to join a holiday to the weekend, which makes a fun extra
line: `TAKE FRI 2 JAN → 4 DAYS OFF`.

## Screens

- **Front:** the whole 72x16 front is a progress bar toward the next day off. It fills from the left:
  a 4 px stub at 60 or more days out, full on the day. The number (days) is at the left, in the light
  tint, and the name follows it in white. Names shorten, then scroll. Wheel dots sit on the bottom row,
  white for the current one. Status screens (`--`, Offline, No dates) have no fill and grey text.
- **Front, tomorrow:** `TOMORROW: BOXING DAY`, with the number in the palette's hot colour.
- **Front, today:** the full bar, a celebration animation (confetti), then a star in the hot colour and
  the holiday name.
- **Back:** the next five holidays, each with its date and days to go, plus the next long weekend and its bridge
  day hint.

## Controls

| Control | Action |
| --- | --- |
| Wheel | Step through upcoming holidays on the front. |
| OK | Toggle between "next holiday" and "next long weekend". |
| Start | Refresh now. |
| Back | Quit. |

## Settings

- `country`: enum of the most common country codes (about 30), default `US`. An enum can be changed
  on the bar itself, with no web UI needed.
- `count_mode`: enum "Calendar days" or "Working days", default calendar days.
- `color`: enum, default `amber`: Amber, Soft pink (`pink`), Mandarine, Pistachio, Lavender, Sky. It sets
  the front's palette: the fill, its hot edge and the number's tint.
- `public_holidays`: boolean, default on. Off: no fetching, no long weekend, OK does nothing, and
  only your own days show. With none set, the front says `No dates` and the back `Add days in the web UI`.
- `custom` group, "Your days off": ten text slots `d1`..`d10`, each `YYYY-MM-DD Name` (name
  optional, `Day off` if empty; 48 bytes max). Text settings are set in the web UI only. They join
  the public holidays in date order, on the front wheel and the back list (still the first eight).
  Slots that don't parse and past dates are skipped. No yearly repeat: a birthday needs its year.

## MVP scope

- Fetch `NextPublicHolidays` once a day, keep the last result in `localStorage`, and count down offline
  between fetches.
- The long-weekend line from `LongWeekend` for the current year, and next year's in December.

## Out of scope

- Regional holidays (`counties`). Company days off go in the custom slots instead.
- School holidays: Nager.Date doesn't cover them.

## Technical notes

- Count days by local date, not 24-hour blocks, so the number changes at midnight. Whether JS
  `Date` follows the device time zone is unverified; test on a device.
- Both responses are tiny, so the default 128 KiB heap is plenty.

## Open questions

1. Which ~30 countries go in the enum? An enum can't hold all 100+ comfortably on the bar.
2. Should "long weekend" be the default view rather than the single holiday? It's the bigger
   emotional number.
3. In working-days mode, should the count include the bridge day?

## Decisions

Answers to the open questions, and the choices the build makes where the spec was silent.

1. **Countries (30):** AR, AT, AU, BE, BR, CA, CH, CZ, DE, DK, ES, FI, FR, GB, GR, HU, IE, IT, JP,
   KR, MX, NL, NO, NZ, PL, PT, SE, SG, US, ZA. Every code is in Nager.Date's `AvailableCountries`.
   Default `US`. Singapore stands in for India, which Nager.Date does not list.
2. **Default view:** the holiday. The front opens on the next holiday (with the wheel dots),
   because it's the one people look up. OK moves to the long weekend in one press.
3. **Working days:** counts Monday to Friday from today up to the holiday, today included, and does
   not remove public holidays. A bridge day counts as a working day, since it's a day you'd work
   unless you take it. Days on the front are the calendar count when the setting is calendar days.
4. **Front layout:** the whole 72x16 front is one progress bar toward the next day off. It fills from the
   left: a 4 px stub at 60 or more days out, full on the day. The fill runs from a near-black tint to a
   mid tone, and its last 3 px (the hot edge) are brightest. It blooms 6 px into the unlit part, which is black (LEDs off).
   It is one 72-column `xpmbitmap`, and a copy of its left part (the mask) hides a scrolling name behind
   the number. The number is `extra_large` at x 2, the name is `normal` white, 4 px after it. Prototyping:
   5 directions, then 10 takes on the progress bar. Picked: take 7's hot edge, take 8's number, take 1's
   name. Dropped: a gradient rectangle, a rounded pixel glow and a bracket glow from a Paper design.
5. **Wheel:** steps through the next eight holidays, and wraps round. It does nothing in long-weekend mode.
6. **Today:** a seven-frame confetti burst at 300 ms steps (2 s), once each day while the app runs
   (a restart on the same day shows it again). Then the star and the name.
7. **Fetching:** one holiday list per day, plus the long weekends for the current year (once, then
   kept) and next year's in December or when none remain this year. With data, the next attempt
   after a failure is the next day. With no data, retries are an hour apart. Start always refreshes.
8. **Cache:** one JSON string in `localStorage` (`next-day-off.cache.v1`): country, holidays
   (date and name), long weekends (start, end, day count, bridge day), the years fetched, and the
   last attempt. Written only after an attempt. Long weekends that have ended are dropped.
9. **Long weekends:** the back shows the first one whose end is today or later. The bridge hint
   uses the first bridge day; if the line doesn't fit the back, it falls back to a shorter form.
10. **Local dates:** the day changes at local midnight, read from the device clock. Whether the
   device's time zone is applied to `Date` is still unverified on a real bar.

## Not verified

- The screens are checked in mockbar only. Mockbar's glyphs are approximations, so the real fonts
  may look different and the scroll and confetti timing are untested on a device.
- Real HTTPS timing (about 1.5 s per request) and the 5 s timeout are not exercised.

## BUSY Bar Emulator findings

- **First launch, JS heap overflow (fatal error 10) at 124 KiB peak.** The log named no response,
  so the cause was the whole app's heap, not one body. Two costs were large: the busy-lib client
  (most of a 37.5 KB bundle) and the two font maps. The `extra_large` map is gone: digit widths are
  hard-coded from busy-lib's metrics. The `small` map is gone too: a 95-entry width table is used.
  busy-lib's client is replaced by direct `fetch` calls to `display/draw` and `apps/settings`, as the
  guide's raw example shows.
- **Result:** first launch peak 48 KiB of 128 KiB (was 124 KiB). Measured on firmware 1.4.1 and 1.3.1.
  `heap_size_kib` is left at the default 128; it was not raised.
- **Checked on the emulator:** first launch with a fresh install, OK (mode toggle), wheel (holiday
  mode only), Start, Back (quits as "finished"), tomorrow (orange 1), Christmas Day (star), long
  weekend (teal), working-days and country settings, firmware 1.3.1. The name "Christmas Day" fits
  in the real font, and the emulator's screenshots confirm it.
- **Not reached on the emulator:** offline (no network switch), the confetti burst (missed, since the
  celebration fires once per process), and the scroll frame (no long name in the real data).


## Hardening

- **Draws refused while the screen is busy:** `display/draw` goes out as plain `fetch`, and each answer
  goes through `shared/draw-gate.ts`. 409 (a BUSY session or firmware screen holds the screen) logs one
  "screen busy" line and retries every 2 s; the next success logs "drawing again". Other refusals and
  network errors log once per cause, with the status and body. The whole frame is resent after any failure.
  `DELETE display/draw` is never used. Tested by `test/draw-gate.test.mjs`; mockbar cannot answer a localhost draw with 409.
- **Icons:** the installed pick is v3 from `icons/variants/`, re-encoded with the emulator's `icon` command.
  The back icon is recoloured to ink (136,255) on transparent (0,0), mode LA, as the sibling apps have it.

## Custom days on the emulator (2026-12-07)

- Checked: five slots set (two future days, one with no name, one bad text, one past date). The good
  ones join Christmas and New Year in date order on the front wheel and the back, and the bad text
  and the past date are skipped. With public holidays off, only the custom days show, there's no
  long weekend, and OK does nothing. With the switch off and no days set, the front says `No dates`
  and the back says `Add days in the web UI`. Heap peak 52.5 of 128 KiB.
- Saved settings from before the new fields existed came back without them (only `country` and
  `count_mode`), until `settings reset`. The code reads a missing `public_holidays` as on and a
  missing `custom` as empty, so an older install still works. `version` stays 1, because bumping it
  would wipe the saved country. If a real bar's web UI doesn't show the new fields after an update,
  bump it to 2.
