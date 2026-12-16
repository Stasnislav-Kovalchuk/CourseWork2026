import fs from 'fs';
import path from 'path';
import BetterSqlite3 from 'better-sqlite3';
import { config } from '../../config';
import { SCHEMA_SQL } from './schema';

/**
 * Патерн Singleton (GoF): у процесі існує лише одне з'єднання з БД.
 * Конструктор приватний, отримати екземпляр можна тільки через getInstance().
 */
export class Database {
  private static instance: Database | null = null;

  readonly connection: BetterSqlite3.Database;

  private constructor(file: string) {
    if (file !== ':memory:') {
      fs.mkdirSync(path.dirname(file), { recursive: true });
    }
    this.connection = new BetterSqlite3(file);
    this.connection.pragma('foreign_keys = ON');
    // Вбудовані LOWER() і LIKE у SQLite не враховують регістр лише для латиниці,
    // тому для пошуку кирилицею реєструємо власну функцію на основі JS toLowerCase().
    this.connection.function('ulower', { deterministic: true }, (value: unknown) =>
      value == null ? null : String(value).toLowerCase(),
    );
    this.connection.exec(SCHEMA_SQL);
  }

  static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database(config.dbFile);
    }
    return Database.instance;
  }

  /** Лише для тестів: закрити поточне з'єднання і відкрити нове (зазвичай ':memory:'). */
  static resetInstance(file: string): Database {
    Database.instance?.connection.close();
    Database.instance = new Database(file);
    return Database.instance;
  }

  /** Виконати кілька запитів однією транзакцією: або всі, або жоден. */
  transaction<T>(fn: () => T): T {
    return this.connection.transaction(fn)();
  }
}
