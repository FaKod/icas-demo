// Append-only event log (see requirement.md §11, development.md §9).
import type { LogEntry, LogEventType } from '../domain/types';

export function makeEntry(
  timeSec: number,
  type: LogEventType,
  message: string,
  payload?: Record<string, unknown>,
): LogEntry {
  return { timeSec, type, message, payload };
}

/** Returns a copy of `log` with `entry` appended (kept pure for the store). */
export function append(log: LogEntry[], entry: LogEntry): LogEntry[] {
  return [...log, entry];
}
