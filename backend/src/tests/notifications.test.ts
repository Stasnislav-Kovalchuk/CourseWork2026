import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NotificationRepository } from '../domain/repositories';
import type { NotificationRecord } from '../domain/types';
import { SmsChannelAdapter, ThirdPartySmsGateway } from '../infrastructure/notifications/adapters';
import { PersistingChannelDecorator, RetryChannelDecorator } from '../infrastructure/notifications/decorators';
import type { NotificationChannel, OutgoingMessage } from '../infrastructure/notifications/NotificationChannel';

/** Репозиторій у пам'яті: зберігає записи в масив замість БД. */
class MemoryNotifications implements NotificationRepository {
  records: Omit<NotificationRecord, 'id' | 'createdAt'>[] = [];
  create(data: Omit<NotificationRecord, 'id' | 'createdAt'>): NotificationRecord {
    this.records.push(data);
    return { ...data, id: this.records.length, createdAt: '' };
  }
  findByUser(): NotificationRecord[] {
    return [];
  }
  findRecent() {
    return [];
  }
}

/** Канал, який перші `failures` разів падає. */
class FlakyChannel implements NotificationChannel {
  readonly type = 'EMAIL' as const;
  calls = 0;
  constructor(private failures: number) {}
  async send(): Promise<void> {
    this.calls++;
    if (this.calls <= this.failures) throw new Error('тимчасова помилка');
  }
}

const message: OutgoingMessage = { userId: 1, to: 'a@b.ua', subject: 'Тема', body: 'Текст' };

describe('Adapter: SMS-шлюз', () => {
  it('приводить номер до формату шлюзу', () => {
    assert.equal(SmsChannelAdapter.normalizePhone('+38 (067) 123-45-67'), '380671234567');
    assert.equal(SmsChannelAdapter.normalizePhone('067 123 45 67'), '380671234567');
  });

  it('перетворює код помилки шлюзу на виняток', async () => {
    const sms = new SmsChannelAdapter(new ThirdPartySmsGateway());
    await assert.rejects(sms.send({ ...message, to: '123' }), /SMS gateway error 21/);
  });
});

describe('Decorator: повтор і збереження в БД', () => {
  it('RetryChannelDecorator повторює, доки не вдасться', async () => {
    const flaky = new FlakyChannel(2);
    await new RetryChannelDecorator(flaky, 3, 1).send(message);
    assert.equal(flaky.calls, 3);
  });

  it('PersistingChannelDecorator зберігає один запис FAILED після всіх спроб', async () => {
    const repo = new MemoryNotifications();
    const channel = new PersistingChannelDecorator(new RetryChannelDecorator(new FlakyChannel(5), 2, 1), repo);
    await assert.rejects(channel.send(message));
    assert.deepEqual(
      repo.records.map((r) => r.status),
      ['FAILED'],
    );
  });
});
