import type { NotificationRepository } from '../../domain/repositories';
import type { NotificationChannel, OutgoingMessage } from './NotificationChannel';

/**
 * Патерн Decorator (GoF).
 * Додає каналу нову поведінку (повторні спроби, запис у БД), не змінюючи
 * класи адаптерів. Декоратори можна вкладати один в одного в будь-якому порядку.
 */
export abstract class ChannelDecorator implements NotificationChannel {
  constructor(protected readonly inner: NotificationChannel) {}

  get type() {
    return this.inner.type;
  }

  send(message: OutgoingMessage): Promise<void> {
    return this.inner.send(message);
  }
}

/** Повторює відправлення, якщо провайдер тимчасово повернув помилку. */
export class RetryChannelDecorator extends ChannelDecorator {
  constructor(
    inner: NotificationChannel,
    private readonly attempts = 3,
    private readonly delayMs = 200,
  ) {
    super(inner);
  }

  async send(message: OutgoingMessage): Promise<void> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= this.attempts; attempt++) {
      try {
        return await this.inner.send(message);
      } catch (err) {
        lastError = err;
        if (attempt < this.attempts) await new Promise((r) => setTimeout(r, this.delayMs * attempt));
      }
    }
    throw lastError;
  }
}

/** Зберігає кожне повідомлення в таблицю notifications: і успішне, і невдале. */
export class PersistingChannelDecorator extends ChannelDecorator {
  constructor(
    inner: NotificationChannel,
    private readonly repository: NotificationRepository,
  ) {
    super(inner);
  }

  async send(message: OutgoingMessage): Promise<void> {
    try {
      await this.inner.send(message);
      this.record(message, 'SENT');
    } catch (err) {
      this.record(message, 'FAILED');
      throw err;
    }
  }

  private record(message: OutgoingMessage, status: 'SENT' | 'FAILED'): void {
    this.repository.create({
      userId: message.userId,
      channel: this.type,
      recipient: message.to,
      subject: message.subject,
      body: message.body,
      status,
    });
  }
}
