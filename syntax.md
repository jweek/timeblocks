# TimeBlocks Schedule Syntax

## Time Blocks:

| Block          | Description             | Format                                       |
| -------------- | ----------------------- | -------------------------------------------- |
| `ALL`          | All days/times.         |                                              |
| `NONE`         | Default. No days/times. |                                              |
| `DW(1-7)`      | Day of the week.        | 1=Mon to 7=Sun                               |
| `DM(1-31)`     | Day of the month.       | 1-31                                         |
| `RDM(1-31)`    | Reverse day of the month. | 1=last day to 31                           |
| `M(1-12)`      | Month of the year.      | 1=Jan to 12=Dec                              |
| `Y(2023)`      | Year.                   | YYYY                                         |
| `H(0-24)`      | Hour of the day.        | 0-23                                         |
| `N(0-60)`      | Minute of the hour.     | 0-59                                         |
| `S(0-60)`      | Second of the minute.   | 0-59                                         |
| `T(1:23)`      | Time.                   | "h", "h:m", "h:m:s"                          |
| `D(2023/1/23)` | Date.                   | "YYYY/M/D", "YYYY/M" (whole month), "M/D"    |
| `R(see below)` | Repeat, Recurrence.     | `Interval`, `Duration`, `[Start]`, `[Count]` |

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
- Ranges wrap when the first argument > second (e.g., DW(6-3) = DW(6,7,1,2,3), H(4-1) = H(4-23,0)).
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
- Daylight saving is ignored: every day has 24 hours. H(2) still matches on the day 2:00 is skipped, and the hour repeated in autumn counts once.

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

//April 12th, any year, to April 15th, 2023.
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
