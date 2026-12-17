import type { SpecializationRepository } from '../../domain/repositories';
import type { Specialization } from '../../domain/types';
import { Database } from '../database/Database';

const SELECT = `
  SELECT s.id, s.name, s.description,
         (SELECT COUNT(*) FROM doctors d WHERE d.specialization_id = s.id AND d.is_active = 1) AS doctorsCount
  FROM specializations s`;

export class SqliteSpecializationRepository implements SpecializationRepository {
  constructor(private readonly db: Database) {}

  findAll(): Specialization[] {
    return this.db.connection
      .prepare(`${SELECT} ORDER BY s.name`)
      .all() as Specialization[];
  }

  findById(id: number): Specialization | null {
    const row = this.db.connection
      .prepare(`${SELECT} WHERE s.id = ?`)
      .get(id) as Specialization | undefined;
    return row ?? null;
  }

  create(name: string, description: string): Specialization {
    const result = this.db.connection
      .prepare('INSERT INTO specializations (name, description) VALUES (?, ?)')
      .run(name.trim(), description.trim());
    return this.findById(Number(result.lastInsertRowid))!;
  }

  update(id: number, name: string, description: string): void {
    this.db.connection
      .prepare('UPDATE specializations SET name = ?, description = ? WHERE id = ?')
      .run(name.trim(), description.trim(), id);
  }
}
