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

See [Examples](https://timeblocks.org/docs/examples).
