import type { PatientRepository, UserRepository } from '../domain/repositories';
import type { ChannelType, NotifyPreference } from '../domain/types';
import type { NotificationCreator } from '../infrastructure/notifications/creators';

/**
 * Надсилає повідомлення користувачу каналами, які він обрав (EMAIL / SMS / BOTH).
 * Для кожного каналу використовує відповідного творця (Factory Method).
 */
export class NotificationService {
  private readonly creators: Map<ChannelType, NotificationCreator>;

  constructor(
    creators: NotificationCreator[],
    private readonly users: UserRepository,
    private readonly patients: PatientRepository,
  ) {
    this.creators = new Map(creators.map((c) => [c.channelType, c]));
  }

  /** Повертає, скількома каналами повідомлення реально доставлено. */
  async notifyUser(userId: number, subject: string, body: string): Promise<number> {
    const user = this.users.findById(userId);
    if (!user) return 0;
    // Лікарі й адміністратори поки отримують лише e-mail.
    const preference: NotifyPreference =
      user.role === 'PATIENT' ? (this.patients.findByUserId(userId)?.notifyPreference ?? 'EMAIL') : 'EMAIL';

    const channels: ChannelType[] = preference === 'BOTH' ? ['EMAIL', 'SMS'] : [preference];
    let delivered = 0;
    for (const type of channels) {
      const creator = this.creators.get(type);
      if (!creator) continue;
      try {
        if (await creator.notify(user, subject, body)) delivered++;
      } catch (err) {
        // Збій одного каналу не має зупиняти інші.
        console.error(`[NotificationService] ${type} to user ${userId} failed:`, (err as Error).message);
      }
    }
    return delivered;
  }
}
