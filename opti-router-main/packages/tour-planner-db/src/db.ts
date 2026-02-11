import { drizzle as drizzleD1 } from 'drizzle-orm/d1';
import { drizzle as drizzleLibsql } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';

export type Db = ReturnType<typeof drizzleD1> | ReturnType<typeof drizzleLibsql>;

const getD1Database = <T,>(db: T) => {
  return drizzleD1(db);
};

const getSqliteDatabase = () => {
  const dbPath = process.env.DB_URL;
  if (!dbPath) {
    throw new Error('Missing DB_URL for SQLite connection.');
  }
  const client = createClient({ url: dbPath });
  return drizzleLibsql(client);
};

export const getDb = <T,>(db?: T | null): Db => {
  return db ? getD1Database(db) : getSqliteDatabase();
};
