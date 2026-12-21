// Expected results, worked out from the documented meaning of each schedule.
//
//   [schedule, start [y, month 1-12, d, h, n, s], tick, count, expected ticks]
//
// Expected ticks are positions from 0, such as "0-4,6". "" means none.
// Sunday 1 January 2023 is the usual start, so with day ticks position 1 is a Monday.

const S = 1, N = 60, H = 3600, D = 86400, MONTH = "month";
const jan1 = [2023, 1, 1];
const week = (schedule, expected) => [schedule, jan1, D, 7, expected];
const hours = (schedule, expected) => [schedule, jan1, H, 24, expected];
const month = (schedule, expected) => [schedule, jan1, D, 31, expected];
const year = (schedule, expected) => [schedule, jan1, D, 365, expected];
const months = (schedule, expected) => [schedule, jan1, MONTH, 12, expected];

const cases = [
  // blocks
  week("ALL", "0-6"),
  week("NONE", ""),
  week("DW(1)", "1"),
  week("DW(7)", "0"),
  week("DW(mon)", "1"),
  week("DW(sun)", "0"),
  week("DW(1-5)", "1-5"),
  month("DM(1,15,31)", "0,14,30"),
  months("M(jan, mar)", "0,2"),
  ["Y(2023)", [2022, 12, 30], D, 4, "2-3"],
  hours("H(9-17)", "9-16"),
  ["N(15-30)", jan1, N, 60, "15-29"],
  ["S(0-10, 45)", jan1, S, 60, "0-9,45"],
  hours("T(9)", "9"),
  ["T(10:05:30)", [2023, 1, 1, 10, 5, 0], S, 60, "30"],
  year("D(3/5)", "63"),
  year("D(2023/3/5)", "63"),
  ["D(2023/3)", [2023, 2, 28], D, 35, "1-31"],
  ["D(2023/3) AND DW(mon)", [2023, 2, 28], D, 35, "6,13,20,27"],
  week("R(2D, 1D, 2023/1/1)", "0,2,4,6"),
  week("(R(2D, 1D, 2023/1/1))", "0,2,4,6"),
  week("NOT (R(2D, 1D, 2023/1/1) OR DW(mon))", "3,5"),
  hours("R(2H, 1H, 9:00, 3)", "9,11,13"),

  // operators
  week("DW(mon) + DW(wed)", "1,3"),
  week("DW(mon) OR DW(wed)", "1,3"),
  week("DW(1-5) - DW(wed)", "1-2,4-5"),
  week("DW(1-5) AND DW(wed-fri)", "3-5"),
  week("NOT DW(1-5)", "0,6"),
  week("!DW(1-5)", "0,6"),
  week("DW(1-2) OR DW(3) - DW(1)", "2-3"),
  week("DW(1) AND DW(1-3) + DW(5)", "1,5"),
  week("DW(1-5) - DW(2) + DW(2)", "1-5"),
  week("DW(1-5) + DW(6) - DW(3)", "1-2,4-6"),
  week("DW(1-3) - !DW(2)", "2"),
  week("DW(1) - NOT DW(2)", ""),
  week("DW(mon) || DW(tue) && DW(tue)", "2"),
  week("DW(mon) OR DW(tue) - DW(tue)", "1"),
  week("(DW(mon) OR DW(tue)) - DW(tue)", "1"),
  week("NOT (DW(mon) OR DW(tue))", "0,3-6"),
  week("dw(Mon) // a comment\r\n", "1"),
  week("dw(Mon) /* a comment */ OR DW(tue)", "1-2"),
  week("/* first */ DW(mon) /* second\r\n   spans lines */ OR /**/ DW(tue) /* // not a line comment */", "1-2"),
  week("DW(mon) /* OR DW(tue) // */ OR DW(wed)", "1,3"),
  week("DW(mon) /*/ OR DW(tue) */ OR DW(wed)", "1,3"),
  week("DW(mon) OR /* a\r\nb */ DW(fri) /* c */", "1,5"),

  // wrapped and single-value ranges
  week("DW(4-1)", "0-1,4-6"),
  week("DW(3-3)", "3"),
  month("DM(28-2)", "0-1,27-30"),
  month("DM(5-5)", "4"),
  months("M(11-2)", "0-1,10-11"),
  months("M(2-2)", "1"),
  hours("H(22-2)", "0-1,22-23"),
  // a range with equal ends is that one point
  hours("H(5-5)", "5"),
  hours("T(9:00-9:00)", "9"),
  ["N(5-5)", [2023, 1, 1], 60, 60, "5"],
  ["S(7-7)", [2023, 1, 1], 1, 60, "7"],
  ["T(9:30-9:30)", [2023, 1, 1, 9, 0, 0], 60, 60, "30"],
  ["T(9:30:15-9:30:15)", [2023, 1, 1, 9, 30, 0], 1, 60, "15"],
  hours("T(22-2)", "0-1,22-23"),
  year("D(12/30-1/2)", "0-1,363-364"),
  ["Y(2025-2023)", [2023, 1, 1], D, 731, "0-364"],

  // the examples in syntax.md
  hours("T(1)", "1"),
  ["T(1:00)", [2023, 1, 1, 1, 0, 0], N, 3, "0"],
  ["T(1:00:00)", [2023, 1, 1, 1, 0, 0], S, 3, "0"],
  months("M(1)", "0"),
  week("DW(mon-sat)", "1-6"),
  months("M(jan, mar)", "0,2"),
  ["R(1day, 10 Minutes)", jan1, N, 20, "0-9"],
  months("M(feb) //Add comments like this.", "1"),
  week("ALL - DW(6,7)", "1-5"),
  week("NOT DW(6,7)", "1-5"),
  ["DW(mon-fri) AND T(9:00:30-17:00:45)", [2023, 1, 2, 9, 0, 0], S, 60, "30-59"],
  ["DW(1-5) AND T(9-17) - T(12-13)", [2023, 1, 2], H, 24, "9-11,13-16"],
  month("M(1) - DW(6,7)", "1-5,8-12,15-19,22-26,29-30"),
  ["(DW(1,3) OR DW(5)) AND T(13-14)", [2023, 1, 2, 13], D, 5, "0,2,4"],
  ["DW(1-5) AND Y(2023) - M(7)", [2023, 6, 29], D, 5, "0-1"],
  ["T(9-10:30, 11:45:15)", [2023, 1, 1, 10, 29, 0], N, 3, "0"],
  year("D(3/5-3/7)", "63-65"),
  year("D(4/12-2023/4/15)", "101-104"),
  ["D(1/3-2023/4/30) AND DW(1-5)", jan1, D, 10, "2-5,8-9"],
  year("D(7/10)", "190"),
  ["DW(1,3,5) && T(15-17)", [2023, 1, 2], H, 24, "15-16"],
  ["T(10:05:30)", [2023, 1, 1, 10, 5, 29], S, 3, "1"],
  ["M(2) - DM(14)", [2023, 2, 12], D, 4, "0-1,3"],
  ["R(3D, 1N, 2023/1/1 10:00, 5)", [2023, 1, 1, 10], D, 20, "0,3,6,9,12"],
  hours("R(2H, 1H, 9:00, 5)", "9,11,13,15,17"),
  ["R(1N, 10S, 1:00:00, 10)", [2023, 1, 1, 1, 0, 0], S, 70, "0-9,60-69"],
  ["R(1Y, 1M, 2023/3/1, 3)", [2023, 2, 28], D, 3, "1-2"],
  hours("R(5 hours, 20 minutes )", "0,5,10,15,20"),
  week("R(3M, 3M, 9:30)", "0-6"),
  hours("R(5H, 5H, 9:00)", "4-23"),
  week("R(1D, 3D, 2023/1/3)", "0-6"),
  month("R(11M, 11M, 2/1)", ""),
  week("R(1D, 1D, 2023/1/4, 3)", "3-5"),
  week("R(1D, 1D, 2023/1/4, -3)", "1-3"),
  week("R(2D, 1D, 2023/1/6, -3)", "1,3,5"),
  ["R(1M, 1D, 2023/3/1, -2)", [2023, 1, 1], D, 90, "31,59"],
  week("R(1D, 1D, 2023/1/7, -3) AND DW(sat)", "6"),
  week("S(0-30) AND (NOT S(0-30) OR M(jan))", "0-6"),
  week("S(0-30) AND (NOT S(0-30) OR M(feb))", ""),
  week("R(2D, 5D, 2023/1/3, 2)", "2-6"),
  week("R(1D, 2D, 2023/1/4, 2)", "3-5"),
  week("R(3D, 2D, 9:30)", "0-6"),
  week("R(1W, 23H, 9:00) AND NOT R(1D, 1D, 0:00)", ""),
  month("DW(mon) || (DM(1-7) && !M(jan))", "1,8,15,22,29"),
  ["R(1Y, 1M, 2023/3/1, 3)", [2023, 3, 31], D, 1, "0"],
  hours("N(10) AND N(20)", ""),
  week("H(9) AND NOT H(9)", ""),
  week("DW(mon) - H(9)", "1"),
  ["N(10)", jan1, 300, 12, "2"],
  months("DM(15)", "0-11"),
  hours("R(1D, 1H, 9)", "9"),
];

// [schedule, expected parse error]
const errors = [
  ["XX", 'Unrecognized token at row:1, col:1-2 "XX"'],
  ["H(9) AND XX", 'Unrecognized token at row:1, col:10-11 "XX"'],
  ["H(9) // c\r\nXX", 'Unrecognized token at row:2, col:1-2 "XX"'],
  ["H(9) AND H(99)", 'Hours must be 23 or less. row:1, col:12-13 "99"'],
  ["H(9))", 'Closing parenthesis without open parenthesis at row:1, col:5 ")"'],
  ["(H(9)", "Unclosed parenthesis at row:1, col:1"],
  ["", "Invalid primary expression"],
  ["   \r\n  ", "Invalid primary expression"],
  ["// only a comment", "Invalid primary expression"],
  ["/* only a comment */", "Invalid primary expression"],
  ["H(9) /* never closed", "Unclosed comment at row:1, col:6"],
  ["H(9)\r\n  /* a\r\nb */ /* c\r\nd", "Unclosed comment at row:3, col:6"],
  ["H(9) /*/ still open", "Unclosed comment at row:1, col:6"],
  ["H(9) /* c */ XX", 'Unrecognized token at row:1, col:14-15 "XX"'],
  ["H(9) /* a\r\nb */ XX", 'Unrecognized token at row:2, col:6-7 "XX"'],
  ["H(9) AND", "Invalid primary expression after row:1, col:6-8"],
  ["AND H(9)", "Invalid expression: Missing block before operator at row:1, col:1-3"],
  ["NOT NOT H(1)", "Invalid expression: consecutive NOT operators at row:1, col:5-7"],
  ["H(9) H(10)", "Unexpected block or operator, an operator is missing before it at row:1, col:6-7"],
  ["-DW(1)", "Invalid expression: + and - go between two blocks. To negate a block, use NOT or ! at row:1, col:1-1"],
  ["+DW(1)", "Invalid expression: + and - go between two blocks. To negate a block, use NOT or ! at row:1, col:1-1"],
  ["--DW(1)", "Invalid expression: + and - go between two blocks. To negate a block, use NOT or ! at row:1, col:1-1"],
  ["NOT -DW(1)", "Invalid expression: + and - go between two blocks. To negate a block, use NOT or ! at row:1, col:5-5"],
  ["DW(1) AND -DW(2)", "Invalid expression: + and - go between two blocks. To negate a block, use NOT or ! at row:1, col:11-11"],
  ["DW(1) - -DW(2)", "Invalid expression: + and - go between two blocks. To negate a block, use NOT or ! at row:1, col:9-9"],
  ["DW(mon) H(9)"],
  ["(H(9)) DW(1)"],
  ["R(1D, 1H, 2023/1/1, 0)"],
  ["D(15)"],
  ["D(2023)"],
  ["R(1D,1H) AND R(1X,1H)", 'Invalid R block interval at row:1, col:16-17 "1X"'],
];

// Things the library gets wrong today. They are reported but do not fail the run.
const known = [
];

module.exports = { MONTH, cases, errors, known };
