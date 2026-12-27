// What the messenger resolves to when the worker says no or says nothing. The worker here is a stand-in.
const { TBWorkerMessenger } = require("timeblocks");

global.window = globalThis;
let failed = 0;
let checked = 0;
const eq = (name, actual, expected) => {
  checked++;
  if (JSON.stringify(actual) === JSON.stringify(expected)) return;
  failed++;
  console.log(`FAIL ${name}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);
};
const messenger = (reply) => {
  const worker = {
    terminate() {},
    postMessage({ id }) {
      if (reply) setTimeout(() => worker.onmessage({ data: { id, ...reply } }));
    },
  };
  return TBWorkerMessenger.getInstance(worker);
};

(async () => {
  const no = { success: false, error: "bad schedule" };
  let m = messenger(no);
  eq("validate resolves with the reason", await m.validateSchedule("H("), no);
  eq("a query resolves with the reason", await m.getRangeData(new Date(0), 1, 60, "H("), no);
  m.destroy();

  // no reply: both wait out their two seconds
  m = messenger(null);
  const [validation, query] = await Promise.all([m.validateSchedule("H(9)"), m.getRangeData(new Date(0), 1, 60, "H(9)")]);
  const late = { success: false, error: "Worker timed out after 0 responses" };
  eq("validate reports a timeout", validation, late);
  eq("a query reports a timeout", query, late);
  m.destroy();

  console.log(`worker: ${checked} checks, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
