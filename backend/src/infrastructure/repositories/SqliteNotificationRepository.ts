import type { NotificationRepository } from '../../domain/repositories';
import type { NotificationRecord } from '../../domain/types';
import { nowLocal } from '../../shared/time';
import { Database } from '../database/Database';

const SELECT = `
  SELECT id, user_id AS userId, channel, recipient, subject, body, status, created_at AS createdAt
  FROM notifications`;

export class SqliteNotificationRepository implements NotificationRepository {
  constructor(private readonly db: Database) {}

  create(data: Omit<NotificationRecord, 'id' | 'createdAt'>): NotificationRecord {
    const result = this.db.connection
      .prepare(
        `INSERT INTO notifications (user_id, channel, recipient, subject, body, status, created_at)
         VALUES (@userId, @channel, @recipient, @subject, @body, @status, @createdAt)`,
      )
      .run({ ...data, createdAt: nowLocal() });
    return this.db.connection.prepare(`${SELECT} WHERE id = ?`).get(Number(result.lastInsertRowid)) as NotificationRecord;
  }

  /** Історія сповіщень користувача, найновіші першими. */
  findByUser(userId: number, limit = 50): NotificationRecord[] {
    return this.db.connection
      .prepare(`${SELECT} WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?`)
      .all(userId, limit) as NotificationRecord[];
  }

  findRecent(limit = 200): (NotificationRecord & { userName: string })[] {
    return this.db.connection
      .prepare(
        `SELECT n.id, n.user_id AS userId, n.channel, n.recipient, n.subject, n.body, n.status,
                n.created_at AS createdAt, u.full_name AS userName
         FROM notifications n JOIN users u ON u.id = n.user_id
         ORDER BY n.created_at DESC, n.id DESC LIMIT ?`,
      )
      .all(limit) as (NotificationRecord & { userName: string })[];
  }
}
