// `node:sqlite` is only available from Node 22.5 (and only unflagged from 23.4), so
// older CI/shell Node builds report `ERR_UNKNOWN_BUILTIN_MODULE` at import time. Keep
// this helper isolated from the rest of the suite so a single suite-level failure does
// not fail the whole run; the app itself never imports it (it is test-only).
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import type { SqlDatabase, SqlExecutor, SqlValue } from '../types';

/** In-memory SqlDatabase backed by Node's built-in SQLite, for unit tests. */
export function createNodeSqlDatabase(): SqlDatabase & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  const args = (params: SqlValue[]) => params as SQLInputValue[];
  const executor: SqlExecutor = {
    execAsync: async (source) => {
      raw.exec(source);
    },
    runAsync: async (source, params) => {
      const result = raw.prepare(source).run(...args(params));
      return { changes: Number(result.changes) };
    },
    getAllAsync: async <T>(source: string, params: SqlValue[]) => raw.prepare(source).all(...args(params)) as T[],
    getFirstAsync: async <T>(source: string, params: SqlValue[]) =>
      (raw.prepare(source).get(...args(params)) as T | undefined) ?? null,
  };
  return {
    ...executor,
    raw,
    transaction: async (task) => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        await task(executor);
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
