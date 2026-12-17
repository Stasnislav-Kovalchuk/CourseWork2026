import type { NewUser, UserRepository } from '../../domain/repositories';
import type { Role, User } from '../../domain/types';
import { nowLocal } from '../../shared/time';
import { Database } from '../database/Database';

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  role: Role;
  full_name: string;
  phone: string | null;
  created_at: string;
}

const toUser = (r: UserRow): User => ({
  id: r.id,
  email: r.email,
  passwordHash: r.password_hash,
  role: r.role,
  fullName: r.full_name,
  phone: r.phone,
  createdAt: r.created_at,
});

export class SqliteUserRepository implements UserRepository {
  constructor(private readonly db: Database) {}

  findById(id: number): User | null {
    const row = this.db.connection.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    return row ? toUser(row) : null;
  }

  findByEmail(email: string): User | null {
    const row = this.db.connection
      .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
      .get(email.trim()) as UserRow | undefined;
    return row ? toUser(row) : null;
  }

  create(data: NewUser): User {
    const result = this.db.connection
      .prepare(
        `INSERT INTO users (email, password_hash, role, full_name, phone, created_at)
         VALUES (@email, @passwordHash, @role, @fullName, @phone, @createdAt)`,
      )
      .run({ ...data, email: data.email.trim().toLowerCase(), createdAt: data.createdAt ?? nowLocal() });
    return this.findById(Number(result.lastInsertRowid))!;
  }

  /** Оновлює лише передані поля. */
  update(id: number, data: Partial<Pick<User, 'fullName' | 'phone' | 'passwordHash'>>): void {
    const current = this.findById(id);
    if (!current) return;
    this.db.connection
      .prepare('UPDATE users SET full_name = ?, phone = ?, password_hash = ? WHERE id = ?')
      .run(
        data.fullName?.trim() || current.fullName,
        data.phone !== undefined ? data.phone : current.phone,
        data.passwordHash ?? current.passwordHash,
        id,
      );
  }
}
