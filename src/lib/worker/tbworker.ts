import { TBLog } from "../tblog";
import { TimeBlocks } from "../timeblocks";
import { TBRangeData } from "../tbrangedata";

/** the worker side: answers the messages a TBWorkerMessenger sends */
class TBWorker {
  /** the most ticks one query may ask for */
  private static readonly MAX_TICKS = 4096;

  static async handle(e: MessageEvent): Promise<void> {
    let response: WorkerResponse = {
      id: e.data.id,
      success: false,
      error: "FAILED",
    };
    try {
      switch (e.data.operation) {
        case "validate":
          response = await TBWorker.validate(e);
          break;
        case "query":
          response = await TBWorker.queryTimeBlocks(e);
          break;
        default:
          response = {
            success: false,
            error: "UNKNOWN MESSAGE RECEIVED BY WORKER:" + e.data.operation,
          };
      }
    } catch (error) {
      response = {
        id: e.data.id,
        success: false,
        error: "ERROR: " + (error as Error).message,
      };
    }
    response.id = e.data.id;
    self.postMessage(response);
  }

  private static async validate(e: MessageEvent): Promise<WorkerResponse> {
    let response: WorkerResponse = {
      id: e.data.id,
      success: false,
      error: "FAILED: validate not implemented",
    };
    if (!e.data.payload || !e.data.payload.schedule) {
      response.error = "FAILED: schedule required";
      return response;
    }
    let schedule = e.data.payload.schedule;
    let tb: TimeBlocks;
    try {
      tb = new TimeBlocks(schedule);
    } catch (error: any) {
      response.error = error.message;
      return response;
    }
    let scheduleInfo = tb.getScheduleInfo();

    response = {
      id: e.data.id,
      success: true,
      result: {
        schedule: schedule,
        asciiTree: scheduleInfo.asciiTree,
        parseHash: scheduleInfo.parseHash,
      },
    };
    return response;
  }

  private static async queryTimeBlocks(e: MessageEvent): Promise<WorkerResponse> {
    if (IS_DEBUG) TBLog.debug("[tb] queryTimeBlocks operation:", e.data.operation);
    if (IS_DEBUG) TBLog.debug("[tb] queryTimeBlocks payload:", e.data.payload);
    if (!e.data.payload) {
      return {
        success: false,
        error: "queryTimeBlocks: no payload",
      };
    }
    if (!e.data.payload.startDateMs) {
      return {
        success: false,
        error: "queryTimeBlocks: no startDateMs",
      };
    }
    if (IS_DEBUG) TBLog.debug("[tb] e.data.payload.startDateMs", e.data.payload.startDateMs);
    let startDate = new Date(Number(e.data.payload.startDateMs));
    if (!e.data.payload.tickCount) {
      return {
        success: false,
        error: "queryTimeBlocks: no tickCount",
      };
    }
    let tickCount = parseInt(e.data.payload.tickCount);
    if (!e.data.payload.tickInterval) {
      return {
        success: false,
        error: "queryTimeBlocks: no tickInterval",
      };
    }
    let tickInterval = parseInt(e.data.payload.tickInterval);

    if (!e.data.payload.schedule) {
      return {
        success: false,
        error: "queryTimeBlocks: no schedule",
      };
    }
    let schedule = e.data.payload.schedule;
    let rangeData: TBRangeData;
    try {
      // the library checks the zone, the interval, the dates and the tick count
      let tb = new TimeBlocks(schedule, { timeZone: e.data.payload.timeZone || undefined });
      rangeData = tb.getRangeData(startDate, tickInterval, tickCount, { maxTicks: TBWorker.MAX_TICKS });
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: true,
      result: {
        startDateMs: rangeData.startDate.getTime(),
        timeZone: rangeData.timeZone,
        tickInterval: rangeData.tickInterval,
        tickCount: rangeData.getTickCount(),
        size: rangeData.bits.size,
        arrayBuffer: rangeData.bits.bits.buffer,
      },
    };
  }
}

self.onmessage = (e: MessageEvent) => TBWorker.handle(e);
