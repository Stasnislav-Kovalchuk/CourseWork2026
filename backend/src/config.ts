import path from 'path';

/** Налаштування застосунку: беруться зі змінних середовища або мають значення за замовчуванням. */
export const config = {
  port: Number(process.env.PORT ?? 4000),
  dbFile: process.env.DB_FILE ?? path.resolve(__dirname, '../data/medbook.db'),
};
