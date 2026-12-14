/**
 * Minimal SQL surface the offline engine depends on. `expo-sqlite` implements it on device,
 * and the unit tests implement it with Node's built-in `node:sqlite`.
 */
export type SqlValue = string | number | null;

export interface SqlRunResult {
  changes: number;
}

export interface SqlExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlValue[]): Promise<SqlRunResult>;
  getAllAsync<T>(source: string, params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SqlValue[]): Promise<T | null>;
}

export interface SqlDatabase extends SqlExecutor {
  /** Run `task` atomically; everything is rolled back if it throws. */
  transaction(task: (tx: SqlExecutor) => Promise<void>): Promise<void>;
}
