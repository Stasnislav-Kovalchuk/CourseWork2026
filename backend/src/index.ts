import { Database } from './infrastructure/database/Database';

const db = Database.getInstance();
const tables = db.connection
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
  .all() as { name: string }[];

console.log('База даних готова. Таблиці:', tables.map((t) => t.name).join(', '));
