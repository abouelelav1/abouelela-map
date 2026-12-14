import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import type { SqlDatabase, SqlExecutor, SqlValue } from './types';

export const GAME_DATABASE_NAME = 'abouelela-game.db';

function wrap(conn: SQLite.SQLiteDatabase): SqlExecutor {
  return {
    execAsync: (source) => conn.execAsync(source),
    runAsync: async (source, params: SqlValue[]) => {
      const result = await conn.runAsync(source, params);
      return { changes: result.changes };
    },
    getAllAsync: <T>(source: string, params: SqlValue[]) => conn.getAllAsync<T>(source, params),
    getFirstAsync: <T>(source: string, params: SqlValue[]) => conn.getFirstAsync<T>(source, params),
  };
}

/** Adapt an expo-sqlite connection to the engine's SqlDatabase interface. */
export function createExpoSqlDatabase(conn: SQLite.SQLiteDatabase): SqlDatabase {
  return {
    ...wrap(conn),
    transaction: async (task) => {
      if (Platform.OS === 'web') {
        // Exclusive transactions are not available on web.
        await conn.withTransactionAsync(() => task(wrap(conn)));
        return;
      }
      await conn.withExclusiveTransactionAsync((txn) => task(wrap(txn)));
    },
  };
}

let openPromise: Promise<SqlDatabase> | null = null;

/** Open (once) the local game-knowledge database. */
export function openGameDatabase(): Promise<SqlDatabase> {
  if (!openPromise) {
    openPromise = (async () => {
      const conn = await SQLite.openDatabaseAsync(GAME_DATABASE_NAME);
      await conn.execAsync('PRAGMA journal_mode = WAL;');
      return createExpoSqlDatabase(conn);
    })().catch((error: unknown) => {
      openPromise = null;
      throw error;
    });
  }
  return openPromise;
}
