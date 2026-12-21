import { TBLogLevel } from "./tbloglevel";

/*
 * Logging for working on the library. Write every call as
 *   if (IS_DEBUG) TBLog.debug("[tb] what happened", data);
 * IS_DEBUG is false in production builds, so the statement and its arguments are
 * removed and this module is left out. Messages start with "[tb]" so that a
 * check can find any that were left in the production bundle.
 */
export class TBLog {
  private static readonly order: Record<TBLogLevel, number> = {
    off: 0,
    error: 1,
    warn: 2,
    info: 3,
    debug: 4,
  };

  /** messages above this level are dropped */
  static level: TBLogLevel = "debug";

  /** where messages go. the default is the matching console method */
  static sink: (level: TBLogLevel, message: string, ...data: unknown[]) => void = (
    level,
    message,
    ...data
  ) => {
    if (level === "off") return;
    console[level](message, ...data);
  };

  private static send(level: Exclude<TBLogLevel, "off">, message: string, data: unknown[]): void {
    if (TBLog.order[level] <= TBLog.order[TBLog.level]) TBLog.sink(level, message, ...data);
  }

  static error(message: string, ...data: unknown[]): void {
    TBLog.send("error", message, data);
  }

  static warn(message: string, ...data: unknown[]): void {
    TBLog.send("warn", message, data);
  }

  static info(message: string, ...data: unknown[]): void {
    TBLog.send("info", message, data);
  }

  static debug(message: string, ...data: unknown[]): void {
    TBLog.send("debug", message, data);
  }
}
