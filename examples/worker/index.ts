import { TBWorkerMessenger } from "timeblocks";
import { element, dateParts, message, onChange } from "../shared/page";

const newMessenger = () => TBWorkerMessenger.getInstance(new Worker("tb-worker.js"));
let messenger = newMessenger();
let latest = 0;

onChange(async () => {
  const request = ++latest;
  const tree = element("tree");
  const bits = element("bits");
  tree.textContent = "";
  bits.textContent = "";

  const schedule = element<HTMLTextAreaElement>("schedule").value;
  const [y, m, d] = dateParts(element<HTMLInputElement>("date").value);
  const start = new Date(y, m, d);
  const interval = Number(element<HTMLSelectElement>("tick").value);
  const count = Number(element<HTMLInputElement>("count").value);

  try {
    const validation = await messenger.validateSchedule(schedule);
    const query = await messenger.getRangeData(start, count, interval, schedule);
    if (request !== latest) return; // a newer edit has taken over
    if (!query.success) throw new Error(query.error);
    if (validation.success) tree.textContent = validation.result.asciiTree;
    bits.textContent = String(query.result.rangeData.bits);
  } catch (error) {
    // a timed out worker is terminated by the library, so start another
    if (message(error).startsWith("Worker timed out")) {
      messenger.destroy();
      messenger = newMessenger();
    }
    throw error;
  }
});
