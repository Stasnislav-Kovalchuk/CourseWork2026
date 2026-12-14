import type { ChannelType } from '../../domain/types';

/** Повідомлення, яке треба доставити користувачу. */
export interface OutgoingMessage {
  userId: number;
  /** E-mail або номер телефону, залежно від каналу. */
  to: string;
  subject: string;
  body: string;
}

/**
 * Спільний інтерфейс каналу доставки.
 * Для Adapter це Target, для Decorator це Component, для Factory Method це Product.
 */
export interface NotificationChannel {
  readonly type: ChannelType;
  send(message: OutgoingMessage): Promise<void>;
}
