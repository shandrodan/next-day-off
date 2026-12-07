# Next Day Off

A countdown to the next public holiday or long weekend, for the BUSY Bar. A shared morale number
for a team: the days to go, big, and the holiday's name next to it.

Status: MVP built, tested on mockbar and BUSY Bar Emulator (firmware 1.4.1 and 1.3.1); not yet run on a device.

## What it shows

- **Front, holiday:** a progress bar fills the front from the left toward the holiday: a short stub 60 or more
  days out, full on the day. The days to go are in a light tint and the holiday name in white. A row of
  dots under the name shows where the wheel is among the next holidays (up to eight).
- **Front, tomorrow:** the same, with the number in the palette's hot colour.
- **Front, long weekend** (OK): the days until it starts, in the same palette, with a label such as `3-DAY WKND`.
- **Front, today:** a two-second confetti burst, then the full bar, a star in the hot colour and the holiday's name.
- **Front, no data:** no fill, grey `--` and `OFFLINE` (with no cached data), or `UPDATING` while Start refreshes.
- **Back:** the next five holidays (date, name, days to go), with the wheel's selection in white. Below
  a divider, the next long weekend and its bridge-day hint, for example `TAKE FRI 9 APR > 5 DAYS OFF`.

Names are the English names from Nager.Date. A name that doesn't fit the front loses its trailing
` Day`, or gets a short form (`Martin Luther King, Jr. Day` shows as `MLK Day`). A name that still
doesn't fit scrolls slowly.

## Controls

| Control | Action |
| --- | --- |
| Wheel | Step through the upcoming holidays on the front (holiday mode). |
| OK | Toggle between the next holiday and the next long weekend. |
| Start | Refresh now. |
| Back | Quit. |

## Settings

- **Country:** one of 30 common countries (default United States). Only nationwide holidays are shown;
  regional ones (a US state, a Scottish holiday) are left out.
- **Count:** calendar days (default), or working days: Monday to Friday between today and the holiday,
  today included. Public holidays are not removed from the count.
- **Colour:** six palettes for the front: Amber (default), Soft pink, Mandarine, Pistachio, Lavender and Sky.

## Data

Nager.Date, no key: `https://date.nager.at/api/v3/NextPublicHolidays/{country}` and
`https://date.nager.at/api/v3/LongWeekend/{year}/{country}`. The app fetches once a day, keeps the
parsed result in `localStorage`, and counts down from it offline. Long weekends for the current year
are fetched once, and next year's too in December or when none are left this year. A failed fetch with
no cache is retried every hour; with a cache, the next attempt is the next day. Start always fetches.

## Run and debug

### On Linux or without a device: mockbar

```sh
npm test                      # build, then the app's tests against mockbar (fake clock and network)
node test/screens.mjs         # every state to screenshots/mock/*-front.png and *-back.png
```

Tests never reach the real network: `test/fixtures.mjs` holds Nager.Date-shaped data.

### On BUSY Bar Emulator

See `AGENTS.md`, the emulator section: `busy-emulator dev --once`, `busy-emulator logs --since-run`,
`busy-emulator screenshot --scale 8`, `busy-emulator press ok`, `busy-emulator time advance 1d`.

### On a BUSY Bar

```sh
npm run typecheck
npm run build && npm run app:install && npm run app:run
npm run app:stop
```

## Layout

- `src/main.ts`: the app (data, countdown, front and back screens, input).
- `src/appmeta/`: manifest, settings (`country`, `count_mode`, `color`) and the icons.
- `test/`: mockbar tests (`app.test.mjs`), fixtures and the screenshot script.
- `prototype/index.html`: the screen design, drawn at device resolution (`PROTOTYPE.md`).
- `docs/PROJECT.md`: the spec and the decisions taken on its open questions.
