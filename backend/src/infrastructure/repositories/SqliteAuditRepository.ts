import type { AuditRepository } from '../../domain/repositories';
import type { AuditRecord } from '../../domain/types';
import { nowLocal } from '../../shared/time';
import { Database } from '../database/Database';

export class SqliteAuditRepository implements AuditRepository {
  constructor(private readonly db: Database) {}

  create(eventType: string, entityId: number | null, details: unknown): void {
    this.db.connection
      .prepare('INSERT INTO audit_log (event_type, entity_id, details, created_at) VALUES (?, ?, ?, ?)')
      .run(eventType, entityId, JSON.stringify(details ?? {}), nowLocal());
  }

  findRecent(limit = 100): AuditRecord[] {
    return this.db.connection
      .prepare(
        `SELECT id, event_type AS eventType, entity_id AS entityId, details, created_at AS createdAt
         FROM audit_log ORDER BY id DESC LIMIT ?`,
      )
      .all(limit) as AuditRecord[];
  }
}
