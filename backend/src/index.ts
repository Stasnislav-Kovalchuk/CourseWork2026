import { createApp } from './app';
import { config } from './config';
import { createContainer } from './container';

const container = createContainer();
container.services.reminders.start();

createApp(container).listen(config.port, () => {
  console.log(`MedBook API: http://localhost:${config.port}/api`);
  console.log(`База даних: ${config.dbFile}`);
});
