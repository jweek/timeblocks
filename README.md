# TimeBlocks

TimeBlocks is a language for defining schedules. With this library, you can define schedules by composing blocks of time with standard operators. 

For example, the schedule below defines Monday-Friday, 9am to 5pm but not the 15th:

```
DW(mon-fri) && H(9-17) - DM(15)
```

A TimeBlocks schedule will return activity data for a time range defined by start date, interval, and tick count. It supports granularity down to the second.

## Table of Contents

1. [Introduction](#introduction)
2. [Installation](#installation)
3. [Features](#features)
4. [Folder Structure](#folder-structure)
5. [Quick Start / Basic Usage](#quick-start-or-basic-usage)
6. [TimeBlocks Schedule Syntax](#timeblocks-schedule-syntax)
7. [Schedule Examples](#examples-1)
8. [License](#license)

## Introduction

TimeBlocks was born out of the need to define schedules in an intuitive way that offered more complexity than what was available. The companion package `timeblocks-ui` adds controls for schedules: a query editor, a block editor, a scrubber and a calendar. 

Created by Jason Week <jweek@blackninja.com>.

## Installation

TimeBlocks is available as an NPM package. Install it using:

```
npm install timeblocks
```

## Features

- Define complex schedules using the [TimeBlocks Schedule Syntax](#timeblocks-schedule-syntax).
- Query schedules to get range data a bit arrays.
- Efficiently handle large amounts of data.
- Optimized to be fast and light.

## Folder Structure

`timeblocks` ships a UMD bundle with type definitions and a worker script. It has no DOM and no stylesheet:
```
├──index.d.ts
├──tb-worker.js
├──timeblocks-esm.js
└──timeblocks.mjs
```

The controls are in `timeblocks-ui` (`ui/`), with a bundle for each control and `timeblocks-ui.css`.

## Quick Start or Basic Usage

```js
import { TimeBlocks, TBInterval } from "timeblocks";

const tb = new TimeBlocks("dw(mon-fri) and h(9-17) and not dm(1-5)", { timeZone: "America/New_York" });
tb.isActive(new Date());
tb.next(new Date());
tb.getRangeData(new Date(), TBInterval.DAY, 30).bits.toString();
```

On a page, no bundler is needed. Load `timeblocks-esm.js`, then `timeblocks-ui.js` and `timeblocks-ui.css`, from `dist/` or a CDN such as `https://unpkg.com/timeblocks@1.3.0/dist/timeblocks-esm.js` and `https://unpkg.com/timeblocks-ui@0.3.0/dist/timeblocks-ui.js`. The core's exports (`TimeBlocks`, `TBInterval`, `TBZone` and the rest) become globals, and the controls are on `TimeBlocksUI`:

```html
<div id="calendar"></div>
<script>
  const calendar = new TimeBlocksUI.TBCalendar(document.getElementById("calendar"), { viewType: "month" });
  calendar.addSchedule(new TimeBlocksUI.TBCalendarSchedule(new TimeBlocks("dw(mon-fri)"), "work", "Work"));
</script>
```

## Examples

The `examples/` folder has runnable pages for the query editor, the block editor, the calendar, the scrubber and the web worker. Once, run `npm ci` and `npm run build` in the root and `npm ci` in `ui/`. Then, in `examples/`:

```
npm install
npm start
```

and open http://localhost:8086. `npm test` in `tests/` checks schedule results.

## Limits

`getRangeData` takes an optional fourth argument with two limits. A query of more than `maxTicks` ticks (1,000,000 by default) fails with a `TBLimitError` before it starts. A query that needs more than `maxSteps` steps (5,000,000 by default, about a second) fails with a `TBLimitError` instead of running on. Two `R` blocks of fixed length are combined by arithmetic and never reach it. It can happen when `R` is negated or has month or year spans. `Infinity` turns either limit off.

```javascript
const bits = tb.getRangeData(start, tickInterval, tickCount, { maxSteps: 1000000, maxTicks: 10000 }).bits;
```

## Returning Range Data from a Schedule

```javascript
import { TimeBlocks, TBInterval } from "timeblocks";

let schedule = `dw(mon-fri) and h(9-17) - dm(10-20)`;

//instantiate TimeBlocks
let tb = new TimeBlocks(schedule, { timeZone: "America/New_York" });

//one tick per day for 31 days, starting at midnight on Jan 1 in New York
let range = tb.getRangeData(tb.toInstant(2023, 1, 1), TBInterval.D, 31);

//output the TBBits data
console.log(range.bits.toString());

```

Every date the library takes or returns is a `Date`. The schedule is read in `timeZone` (an IANA name, the machine's zone by default), and a range of ticks has 24 hours in every day of that zone's clock. `tb.wallClock(date)` gives the year, month, day, hour, minute, second and weekday a `Date` has in the zone. `tb.toInstant(year, month, day, hour, minute, second)` goes the other way. `tickInterval` is any whole number of seconds. Multiples of `TBInterval.MONTH` and `TBInterval.YEAR` step calendar months and years.

`TBRangeData` also has `tickStart(i)`, `tickEnd(i)`, `tickIndex(date)`, `isActive(from, to)` and `getActiveRanges()`.

## Asking About One Moment

```javascript
tb.isActive(new Date());                  // true if the schedule is on now
tb.next(new Date());                      // the next second it is on, or null
tb.next(new Date(), TBInterval.DAY);      // only look a day ahead
tb.prev(new Date());                      // the last second it was on, or null
```

`describe()` returns a short English description, such as `Mon–Fri 9–17 except 12–13`. It never throws.

`next` and `prev` are strict: the result is a later or earlier second than the one given. They look `within` seconds (five years by default) and return `null` if nothing matches. They take `{ maxSteps }` like `getRangeData`.

## Errors

A schedule that does not parse throws a `TBParseError`, with `row`, `colStart` and `colEnd` for the problem. A query over a limit throws a `TBLimitError`. Both extend `TBError`, which the library throws for any other bad argument.

# TimeBlocks Schedule Syntax

## Time Blocks:

| Block          | Description             | Format                                       |
| -------------- | ----------------------- | -------------------------------------------- |
| `ALL`          | All days/times.         |                                              |
| `NONE`         | Default. No days/times. |                                              |
| `DW(1-7)`      | Day of the week.        | 1=Mon to 7=Sun                               |
| `DM(1-31)`     | Day of the month.       | 1-31                                         |
| `RDM(1-31)`    | Reverse day of the month. | 1=last to 31=first                         |
| `M(1-12)`      | Month of the year.      | 1=Jan to 12=Dec                              |
| `Y(2023)`      | Year.                   | YYYY                                         |
| `H(0-24)`      | Hour of the day.        | 0-23*                                        |
| `N(0-60)`      | Minute of the hour.     | 0-59*                                        |
| `S(0-60)`      | Second of the minute.   | 0-59*                                        |
| `T(1:23)`      | Time.                   | "h", "h:m", "h:m:s"                          |
| `D(2023/1/23)` | Date.                   | "YYYY/M/D", "YYYY/M" (whole month), "M/D"    |
| `R(see below)` | Repeat, Recurrence.     | `Interval`, `Duration`, `[Start]`, `[Count]` |

\* +1 for ranges

### R Block Arguments:

- **Interval**: Gap between occurrences. Format: "{1+} {unit}".
- **Duration**: Length of each occurrence. Format: "{1+} {unit}". A duration longer than the interval makes occurrences overlap.
  - {unit} = Y, M, W, D, H, N, S.
  - Examples: 1D, 2W, 3H, 120N.
  - M and Y are calendar months and years. A start on the 29th to 31st moves to the last day of shorter months.
- **Start**: Optional. A date, a time, or both separated by a space, in either order.
  - Date: "YYYY/M/D", "YYYY/M", "YYYY" or "M/D".
  - Date omission repeats the pattern daily.
  - Year omission ("M/D") repeats the pattern yearly.
  - With a year, there is one pattern, running before and after the start unless a count limits it.
  - Time defaults to "00:00" (midnight).
- **Count**: Optional. A whole number other than 0.
  - Positive counts forward from the start: 3 is the start and the two after.
  - Negative counts back, ending with the start.
  - No count means unlimited repetitions in BOTH directions. With no year in the start, the count applies to each day or year.

## Behavior Notes:

- The TimeBlocks syntax is case insensitive.
- Blocks accept one or more points and ranges as arguments.
  - Points are single values (e.g., DW(1) = Monday).
  - Ranges are two values separated by a dash (e.g., DW(1-3) = Monday, Tuesday, Wednesday).
  - Points and ranges mix in one list (e.g., H(1-4,6) = H(1,2,3,6)).
- Non-time ranges (DW,DM,M,Y,D) INCLUDE the end value. e.g. DM(1-3) = DM(1,2,3).
- Time ranges (H,N,S,T) EXCLUDE the end value. e.g. H(1-3) = H(1,2).
- A range with equal ends is that one point (e.g., H(9-9) = H(9), T(9:30-9:30) = T(9:30)).
- Ranges wrap when the first argument > second (e.g., DW(6-3) = DW(6,7,1,2,3), H(4-1) = H(4-24,0)).
- Dates are not validated (e.g., D(2/30) is valid but will never match). A range covers the days that exist in it, so D(2/30-3/31) = D(3/1-3/31).

## Specificity and Duration:

- Values occupy a unit of time related to their specificity.

```timeblocks
//1 hour starting at 1:00.
T(1)

//1 minute starting at 1:00.
T(1:00)

//1 second starting at 1:00.
T(1:00:00)

//The entire month of January.
M(1)
```

## Operators:

- +: Add time blocks (same as OR).
- -: Exclude time blocks (a - b = a AND NOT b).
- AND, OR: Combine conditions.
- NOT: Reverse the block or group after it. It is the only prefix operator: -a, +a and NOT NOT a are errors. Write NOT (NOT a).
- Precedence: (), NOT, then AND, OR, + and - together. Those four are one level, applied strictly left to right: a OR b - c = (a OR b) - c. Use parentheses for anything else.
- Blocks must be joined by an operator: H(9) H(10) is an error.

## Aliases:

- Operators &&, ||, and ! are also accepted.

```timeblocks
// = DW(1-6)
DW(mon-sat)

// = M(1, 3)
M(jan, mar)

// = R(1D, 10N)
R(1day, 10 Minutes)
```

- year(s) = Y
- month(s) = M
- week(s) = W
- day(s) = D
- hour(s) = H
- minute(s) = N
- second(s) = S

## Comments:

`//` runs to the end of the line. `/* ... */` may span lines. Comments go between blocks and operators, not inside a block's parentheses. A `/*` without a closing `*/` is an error.

```timeblocks
M(feb) //Add comments like this.

M(feb) /* or like this. */
```

## Time Zones and Daylight Saving:

- Times are read in the time zone set on the TimeBlocks object: the machine's zone unless a timeZone is given.
- Daylight saving: A schedule is evaluated against the time zone's wall clock. A day always contains 24 hours of ticks. In real time, the hour repeated in autumn occurs twice, so a schedule covering that hour is active twice. The hour skipped in spring never occurs, so a schedule covering that hour is not active then. The `tbjob` scheduler adjusts for both, so that a large-interval job runs neither twice nor not at all.

## Examples:

```timeblocks
//Weekdays, 9:00-17:00, not 12:00-13:00.
DW(1-5) AND T(9-17) - T(12-13)

//Mon, Wed and Fri, in January or March. Names and lists.
DW(mon,wed,fri) AND M(jan,mar)

//Weekdays in 2023, not July. Years, months, - to exclude.
DW(1-5) AND Y(2023) - M(7)

//Work hours, except 25 December and 1 January.
DW(1-5) AND T(9-17) - D(12/25) - D(1/1)

//Thanksgiving, the fourth Thursday of November. The nth weekday of a
//month always falls in the same days: 1-7, 8-14, 15-21 and 22-28.
M(nov) AND DW(thu) AND DM(22-28)

//The last Friday of every month. RDM counts days back from the month's last.
DW(fri) AND RDM(1-7)

//Mon and Wed, or Fri, 13:00-14:00. Parentheses.
(DW(1,3) OR DW(5)) AND T(13-14)

//Everything except weekends.
ALL - DW(6,7)

//Night shift, 22:00 to 6:00. A range that wraps past midnight.
T(22-6)

//9:00-10:30, and the second 11:45:15.
T(9-10:30, 11:45:15)

//March 5th to 7th, any year.
D(3/5-3/7)

//April 12th to April 15th, 2023.
D(4/12-2023/4/15)

//All of March 2023.
D(2023/3)

//Every 3 days for 1 minute from 1 Jan 2023 10:00, 5 times.
R(3D, 1N, 2023/1/1 10:00, 5)

//The 5 occurrences ending on 1 Jan 2023 10:00.
R(3D, 1N, 2023/1/1 10:00, -5)

//Daily, every 5 hours for 20 minutes, one of them at 9:00. Unit words.
R(5 hours, 20 minutes, 9:00)

//Every other Monday, starting 2 Jan 2023.
R(2W, 1D, 2023/1/2)

//Every year on 27 February for 2 days.
R(1Y, 2D, 2/27)

//Mon, or the first week of the month except January.
//&&, || and ! are the same as AND, OR and NOT.
DW(mon) || (DM(1-7) && !M(jan))
```

## License

TimeBlocks is released under the MIT License. See LICENSE.txt.

It is provided as is, without support.






