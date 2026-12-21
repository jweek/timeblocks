// Times typical R block queries. Run with `npm run bench`. Not part of `npm test`: the
// numbers depend on the machine. Check that nothing is far out of line with the rest.
const log = (...a) => process.stdout.write(a.join(" ") + "\n");
const m = require("timeblocks");
const H = 3600, D = 86400;
const rows = [
  ["every 3 days, dated", "R(3D, 1D, 2023/1/1)", D, 3650],
  ["every 2 weeks, dated, hourly", "R(2W, 1D, 2023/1/2 9:00)", H, 8760],
  ["every other hour, time only", "R(2H, 1H, 9:00)", 900, 2880],
  ["monthly, dated, daily ticks", "R(1M, 3D, 2023/1/31)", D, 3650],
  ["monthly, dated, hourly ticks", "R(1M, 3D, 2023/1/31 9:00)", H, 8760],
  ["monthly, dated, 100 yearly", "R(1M, 3D, 2023/1/31)", 31536000, 100],
  ["monthly, with count", "R(1M, 1D, 2023/1/1, 12)", D, 3650],
  ["yearly, dated, hourly", "R(1Y, 2D, 2023/2/27 9:30)", H, 8760],
  ["yearly, no year in start, hourly", "R(1Y, 2D, 2/27 9:30)", H, 8760],
  ["every 3 months, no year, daily", "R(3M, 1M, 1/1 0:00)", D, 3650],
  ["month spans, time only start, hourly", "R(3Y, 3M, 9:30)", H, 8760],
  ["monthly AND weekdays", "R(1M, 10D, 2023/1/1) AND DW(mon-fri)", D, 3650],
  ["monthly AND H(9-17)", "R(1M, 10D, 2023/1/1) AND H(9-17)", H, 8760],
  ["monthly minus another monthly", "R(1M, 10D, 2023/1/1) - R(1M, 3D, 2023/1/5)", D, 3650],
  ["two month-span R, AND, hourly", "R(1M, 10D, 2023/1/1) AND R(2M, 40D, 2023/1/20)", H, 8760],
  ["five fixed R, AND, hourly", "R(2D, 1D, 2023/1/1) AND R(3D, 2D, 2023/1/1) AND R(5D, 4D, 2023/1/1) AND R(7D, 6D, 2023/1/1) AND R(11D, 10D, 2023/1/1)", H, 8760],
  ["ten fixed R, OR, hourly", Array.from({ length: 10 }, (_, i) => `R(${i + 2}H, 1H, 0:00)`).join(" OR "), H, 8760],
  ["R minus 20 date blocks", "R(1D, 1D, 2023/1/1) - (" + Array.from({ length: 20 }, (_, i) => `D(${1 + i % 12}/${1 + i})`).join(" OR ") + ")", D, 3650],
];
for (const [name, q, tick, n] of rows) {
  let tb;
  try { tb = new m.TimeBlocks(q, { timeZone: "UTC" }); } catch (e) { log(name.padEnd(40), "parse error", e.message); continue; }
  let reps = 0, r = "";
  const t0 = process.hrtime.bigint();
  try { while (Number(process.hrtime.bigint() - t0) / 1e6 < 300) { tb.getRangeData(new Date(Date.UTC(2023, 0, 1)), tick, n); reps++; } } catch (e) { r = e.name; }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / Math.max(reps, 1);
  log(name.padEnd(40), String(n).padStart(5), "ticks", r || (ms.toFixed(2) + " ms").padStart(10), r ? "" : (ms * 1000 / n).toFixed(2) + " us/tick");
}
