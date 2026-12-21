import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

const g = globalThis as unknown as { sqlite?: Database.Database };
const sqlite = g.sqlite ?? new Database(process.env.DATABASE_FILE ?? 'sqlite.db');
if (process.env.NODE_ENV !== 'production') g.sqlite = sqlite;

sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle({ client: sqlite, schema });