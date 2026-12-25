// The random point queries: next and prev of random schedules around the days the clocks change,
// each with the answer from a second by second scan of the window (isActive, one instant at a time).
// pointquery.js checks them against the library and cli/conformance has them for every implementation.
const { TimeBlocks } = require("timeblocks");

let seed = 20261220;
const random = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n);
const pick = (list) => list[random(list.length)];

const ZONES = ["America/New_York", "Australia/Sydney", "Australia/Lord_Howe", "Asia/Tokyo", "UTC"];
// the days the clocks change in each zone, and an ordinary day
const CHANGES = {
  "America/New_York": [[2023, 3, 12], [2023, 11, 5], [2023, 6, 20]],
  "Australia/Sydney": [[2023, 10, 1], [2023, 4, 2], [2023, 6, 20]],
  "Australia/Lord_Howe": [[2023, 10, 1], [2023, 4, 2], [2023, 6, 20]],
  "Asia/Tokyo": [[2023, 3, 12], [2023, 11, 5], [2023, 6, 20]],
  UTC: [[2023, 3, 12], [2023, 11, 5], [2023, 6, 20]],
};
const leaf = () =>
  pick([
    () => `H(${random(24)})`,
    () => `H(${random(24)}-${random(24)})`,
    () => `N(${random(60)})`,
    () => `S(${random(60)})`,
    () => {
      const m = random(60);
      return `T(${random(24)}:${m}-${random(24)}:${(m + 1 + random(59)) % 60})`;
    },
    () => `DW(${1 + random(7)})`,
    () => `RDM(${1 + random(31)}-${1 + random(31)})`,
    () => `R(${1 + random(4)}H, 1H, ${random(24)}:00)`,
    () => `H(2) AND N(${random(60)})`,
    () => `H(1) AND S(${random(60)})`,
  ])();
const query = () => leaf() + pick([" OR ", " AND ", " - "]) + leaf() + (random(2) ? pick([" OR ", " - "]) + leaf() : "");

// a second by second scan of the instants of a window, from the one-second ticks
const scan = (tb, from, to) => {
  // the instants in [from, to] in seconds that are on, in order
  const out = [];
  const total = to - from + 1;
  for (let at = 0; at < total; at += 3600) {
    const n = Math.min(3600, total - at);
    // ticks of one second from an instant are on the wall clock, so ask for one instant at a time
    for (let i = 0; i < n; i++) {
      if (tb.isActive(new Date((from + at + i) * 1000))) out.push(from + at + i);
    }
  }
  return out;
};


// the spans inside [from, to) in seconds, from the scanned on seconds: [start, end) pairs, cut to the window
const spansOf = (on, from, to) => {
  const out = [];
  for (const t of on) {
    if (t < from || t >= to) continue;
    const last = out[out.length - 1];
    if (last && last[1] === t) last[1] = t + 1;
    else out.push([t, t + 1]);
  }
  return out;
};

let built = null;

/** every case from one set of scans: { points, spans } */
function build() {
  if (built) return built;
  const cases = [];
  const spans = [];
  for (const zone of ZONES) {
    for (const day of CHANGES[zone]) {
      for (let k = 0; k < 14; k++) {
        const text = query();
        const tb = new TimeBlocks(text, { timeZone: zone });
        const dayStart = tb.toInstant(...day).getTime() / 1000;
        // a window of about two days around the change, scanned once
        const windowFrom = dayStart - 6 * 3600;
        const windowTo = dayStart + 36 * 3600;
        const on = scan(tb, windowFrom, windowTo);
        for (let q = 0; q < 6; q++) {
          const within = pick([1, 2, 59, 3600, 4 * 3600, 10 * 3600]);
          // the whole window of the query stays inside what was scanned
          const start = windowFrom + within + random(windowTo - windowFrom - 2 * within);
          const wantNext = on.find((t) => t > start && t <= start + within);
          const wantPrev = [...on].reverse().find((t) => t < start && t >= start - within);
          cases.push({
            schedule: text,
            zone,
            from: start * 1000 + 250,
            within,
            next: wantNext === undefined ? null : wantNext * 1000,
            prev: wantPrev === undefined ? null : wantPrev * 1000,
          });
        }
        // spans: the nearest few in a window, forwards from its start or backwards from its end
        for (let q = 0; q < 3; q++) {
          const length = pick([3600, 6 * 3600, 20 * 3600]);
          const from = windowFrom + random(windowTo - windowFrom - length);
          const to = from + length;
          const max = pick([1, 2, 3, 100]);
          const back = random(2) === 1;
          const all = spansOf(on, from, to);
          const picked = back ? all.slice(-max) : all.slice(0, max);
          // a side is null where the run goes on past the far edge of the window
          const list = picked.map(([a, b]) => [
            back && a === from ? null : a * 1000,
            !back && b === to ? null : b * 1000,
          ]);
          spans.push({ schedule: text, zone, from: from * 1000, to: to * 1000, back, max, spans: list });
        }
      }
    }
  }
  built = { points: cases, spans };
  return built;
}

/** [{ schedule, zone, from (ms), within (s), next (ms or null), prev (ms or null) }] */
const generate = () => build().points;

/** [{ schedule, zone, from (ms), to (ms), back, max, spans: [[start, end] in ms, null past the window] }] */
const generateSpans = () => build().spans;

module.exports = { ZONES, random, pick, query, generate, generateSpans };
