import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ByDayStrategy, ByMonthStrategy } from '../services/reports/grouping';
import { ValidationError } from '../shared/errors';
import { freshContainer, seedBasic } from './helpers';

describe('Strategy: групування у звітах', () => {
  it('за днем повертає всі дні періоду, без пропусків', () => {
    assert.deepEqual(new ByDayStrategy().allKeys('2026-02-27', '2026-03-02'), [
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
    ]);
  });

  it('за місяцем переходить через Новий рік', () => {
    assert.deepEqual(new ByMonthStrategy().allKeys('2026-11-15', '2027-01-10'), ['2026-11', '2026-12', '2027-01']);
  });
});

describe('Template Method: звіти', () => {
  it('завантаженість: 5 робочих днів по 8 год із прийомом 30 хв = 80 слотів', async () => {
    const c = freshContainer();
    await seedBasic(c);
    // 2026-12-07 — понеділок, 2026-12-13 — неділя
    const report = c.services.reports.create('doctor-workload').generate({ from: '2026-12-07', to: '2026-12-13' });
    assert.equal(report.rows[0].capacity, 80);
    assert.equal(report.rows[0].utilization, 0);
  });

  it('перевіряє період і тип звіту', () => {
    const c = freshContainer();
    const reports = c.services.reports;
    assert.throws(() => reports.create('doctor-workload').generate({ from: '2026-12-10', to: '2026-12-01' }), ValidationError);
    assert.throws(() => reports.create('unknown'), /Невідомий тип/);
    assert.throws(() => reports.create('new-patients', 'doctor'), /лише за днем або місяцем/);
  });
});
