import { createApp } from './app';
import { config } from './config';
import { createContainer } from './container';
import { Database } from './infrastructure/database/Database';
import { seedDemoData } from './infrastructure/database/seed';

async function bootstrap(): Promise<void> {
  // Перший запуск у хмарі: база на томі порожня — наповнюємо демо-даними.
  if (config.seedIfEmpty) {
    const { n } = Database.getInstance().connection.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number };
    if (n === 0) {
      console.log('База порожня: створюю демо-дані (SEED_IF_EMPTY=true)');
      await seedDemoData();
    }
  }

  const container = createContainer();
  container.services.reminders.start();

  createApp(container).listen(config.port, () => {
    console.log(`MedBook API: http://localhost:${config.port}/api`);
    console.log(`База даних: ${config.dbFile}`);
  });
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
