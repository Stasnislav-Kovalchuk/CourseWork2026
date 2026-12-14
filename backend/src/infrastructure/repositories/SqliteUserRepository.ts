import type { NewUser, UserRepository } from '../../domain/repositories';
import type { Role, User } from '../../domain/types';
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
        `INSERT INTO users (email, password_hash, role, full_name, phone)
         VALUES (@email, @passwordHash, @role, @fullName, @phone)`,
      )
      .run({ ...data, email: data.email.trim().toLowerCase() });
    return this.findById(Number(result.lastInsertRowid))!;
  }
}
