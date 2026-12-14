import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../../config';
import type { NotificationRepository } from '../../domain/repositories';
import type { ChannelType, User } from '../../domain/types';
import { EmailChannelAdapter, SmsChannelAdapter, ThirdPartySmsGateway } from './adapters';
import { PersistingChannelDecorator, RetryChannelDecorator } from './decorators';
import type { NotificationChannel } from './NotificationChannel';

/**
 * Патерн Factory Method (GoF).
 * Базовий клас містить спільний алгоритм «знайти адресу -> створити канал -> надіслати»,
 * а підкласи перевизначають фабричний метод createChannel() і вирішують,
 * ЯКИЙ канал створити і якими декораторами його обгорнути.
 */
export abstract class NotificationCreator {
  abstract readonly channelType: ChannelType;

  /** Фабричний метод. */
  protected abstract createChannel(): NotificationChannel;

  /** Адреса для цього каналу: e-mail або телефон. null, якщо її немає. */
  protected abstract resolveAddress(user: User): string | null;

  async notify(user: User, subject: string, body: string): Promise<boolean> {
    const to = this.resolveAddress(user);
    if (!to) return false;
    const channel = this.createChannel();
    await channel.send({ userId: user.id, to, subject, body });
    return true;
  }
}

export class EmailNotificationCreator extends NotificationCreator {
  readonly channelType = 'EMAIL' as const;

  constructor(
    private readonly repository: NotificationRepository,
    private readonly transporter: Transporter = EmailNotificationCreator.defaultTransport(),
  ) {
    super();
  }

  protected createChannel(): NotificationChannel {
    return new PersistingChannelDecorator(
      new RetryChannelDecorator(new EmailChannelAdapter(this.transporter, config.mailFrom)),
      this.repository,
    );
  }

  protected resolveAddress(user: User): string | null {
    return user.email || null;
  }

  /** Справжній SMTP, якщо він налаштований. Інакше jsonTransport: лист формується, але нікуди не йде. */
  static defaultTransport(): Transporter {
    if (config.smtp) {
      return nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        auth: { user: config.smtp.user, pass: config.smtp.pass },
      });
    }
    return nodemailer.createTransport({ jsonTransport: true });
  }
}

export class SmsNotificationCreator extends NotificationCreator {
  readonly channelType = 'SMS' as const;

  constructor(
    private readonly repository: NotificationRepository,
    private readonly gateway: ThirdPartySmsGateway = new ThirdPartySmsGateway(),
  ) {
    super();
  }

  protected createChannel(): NotificationChannel {
    return new PersistingChannelDecorator(
      new RetryChannelDecorator(new SmsChannelAdapter(this.gateway), 2),
      this.repository,
    );
  }

  protected resolveAddress(user: User): string | null {
    return user.phone || null;
  }
}
