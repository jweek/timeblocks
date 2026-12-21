import { TBError } from "../tberror";
import { TBLog } from "../tblog";
import { TBBits } from "../tbbits";
import { TBRangeData } from "../tbrangedata";

/**
 * @class TBWorkerMessenger
 * @classdesc TBWorkerMessenger provides a wrapper for communicating with the worker
 */
export class TBWorkerMessenger {
  private _worker!: Worker;
  private responseHandlers: Map<number, (response: any) => void> = new Map();
  private messageId = 0;

  private static _instance: TBWorkerMessenger;

  private constructor(worker: Worker | null = null) {
    if (TBWorkerMessenger._instance) {
      return TBWorkerMessenger._instance;
    }
    if (!worker) {
      throw new TBError("worker is required");
    }
    this._worker = worker;
    this._worker.onmessage = this._handleWorkerMessage;
    TBWorkerMessenger._instance = this;
  }

  /**
   * terminates the worker
   */
  terminate() {
    this._worker.terminate();
  }

  /**
   * destroys the instance
   */
  destroy() {
    this.terminate();
    this.responseHandlers.clear();
    this._worker = null as any;
    TBWorkerMessenger._instance = null as any;
  }

  /**
   * handles the worker message
   * @param {MessageEvent} e the message event
   */
  private _handleWorkerMessage = (e: MessageEvent) => {
    //console.log("AmProc._handleWorkerMessage", e);
    const data = e.data;
    const handler = this.responseHandlers.get(data.id);
    if (handler) {
      handler(data);
    }
  };

  /**
   * a generic method to request an operation from the worker
   * @param {string} operation the requested operation
   * @param {object} payload the payload to send to the worker
   * @param {number} timeout the timeout in milliseconds
   * @param {Function} responseHandlerCallback the callback to invoke when the worker responds
   * @returns {Promise<WorkerResponse>} a promise that resolves when the worker responds or rejects on timeout
   */
  messageWorker(
    operation: string,
    payload: { [key: string]: any } = {},
    timeout = 2000,
    responseHandlerCallback: (response: WorkerResponse) => void = () => {}
  ): Promise<WorkerResponse> {
    return new Promise((resolve, reject) => {
      let responseCount = 0;
      const id = ++this.messageId;
      let timer: number;

      const resetTimer = () => {
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          this.responseHandlers.delete(id);
          this.terminate();
          reject(
            new Error("Worker timed out after " + responseCount + " responses")
          );
        }, timeout);
      };

      this.responseHandlers.set(id, (response: WorkerResponse) => {
        responseCount++;
        resetTimer();
        responseHandlerCallback(response);

        if (!response.success) {
          clearTimeout(timer);
          this.responseHandlers.delete(id);
          reject(response);
        } else if (!response.moreToFollow) {
          clearTimeout(timer);
          this.responseHandlers.delete(id);
          resolve(response);
        } else {
          //wait for next response or timeout
        }
      });

      resetTimer();
      this._worker.postMessage({ id, operation, payload });
    });
  }

  /**
   * singleton instance of TBWorkerMessenger
   * @param {Worker} worker the worker
   * @returns {TBWorkerMessenger} the instance
   */
  static getInstance(worker: Worker | null = null): TBWorkerMessenger {
    if (!TBWorkerMessenger._instance) {
      TBWorkerMessenger._instance = new TBWorkerMessenger(worker);
    }
    return TBWorkerMessenger._instance;
  }

  /**
   * validates the schedule
   * @param {string} schedule the schedule to validate
   * @returns {Promise<WorkerResponse>} a promise that resolves when the worker responds or rejects on timeout
   */
  async validateSchedule(schedule: string): Promise<WorkerResponse> {
    try {
      let response = this.messageWorker(
        "validate",
        { schedule: schedule },
        2000
      );
      return response;
    } catch (error) {
      // Check if error is an object with 'error' property
      if (typeof error === "object" && error !== null && "error" in error) {
        // Extract the error message if available
        const errorMessage = (error as { error: string }).error;
        return {
          success: false,
          error: errorMessage || "Failed to validate schedule",
        };
      } else {
        // For cases where error structure is not as expected
        return {
          success: false,
          error: "Failed to validate schedule",
        };
      }
    }
  }

  /**
   * gets the range data
   * @param {Date} startDate the instant the first tick starts
   * @param {number} tickCount the number of ticks to return
   * @param {number} tickInterval the tick interval in seconds
   * @param {string} schedule the schedule
   * @param {string} [timeZone] the zone the schedule is read in. Defaults to the zone of the worker, which is the machine's
   * @returns {Promise<WorkerResponse>} result: {rangeData: TBRangeData} on success
   */
  async getRangeData(
    startDate: Date,
    tickCount: number,
    tickInterval: number,
    schedule: string,
    timeZone?: string
  ): Promise<WorkerResponse> {
    try {
      let response = await this.messageWorker("query", {
        startDateMs: startDate.getTime(),
        tickCount,
        tickInterval,
        schedule,
        timeZone,
      });

      if (response.success) {
        let responseBits = new TBBits(
          response.result.size,
          response.result.arrayBuffer
        );
        if (IS_DEBUG) TBLog.debug("[tb] responseBits", responseBits);

        let rangeData = new TBRangeData(
          new Date(response.result.startDateMs),
          response.result.tickInterval,
          responseBits,
          response.result.timeZone
        );

        return {
          success: true,
          result: { rangeData: rangeData },
        };
      } else {
        return {
          success: false,
          error: response.error,
        };
      }
    } catch (error) {
      // Check if error is an object with 'error' property
      if (typeof error === "object" && error !== null && "error" in error) {
        // Extract the error message if available
        const errorMessage = (error as { error: string }).error;
        return {
          success: false,
          error: errorMessage || "Failed to get range data",
        };
      } else {
        // For cases where error structure is not as expected
        return {
          success: false,
          error: "Failed to get range data",
        };
      }
    }
  }
}
