import { ValidationError } from '../../shared/errors';
import { addDays, isValidDate, nowLocal, toDateString } from '../../shared/time';

export interface ReportParams {
  from: string; // 'YYYY-MM-DD' включно
  to: string; // 'YYYY-MM-DD' включно
}

export interface ReportColumn {
  key: string;
  label: string;
}

export type ReportRow = Record<string, string | number>;

export interface ReportResult {
  type: string;
  title: string;
  params: ReportParams & Record<string, unknown>;
  columns: ReportColumn[];
  rows: ReportRow[];
  summary: { label: string; value: string | number }[];
  generatedAt: string;
}

/**
 * Патерн Template Method (GoF).
 * generate() задає однаковий для всіх звітів порядок кроків:
 *   1) normalize — перевірити й доповнити параметри (hook, є типова реалізація);
 *   2) fetch     — вибрати сирі дані з БД (абстрактний крок);
 *   3) aggregate — згрупувати дані в рядки звіту (абстрактний крок);
 *   4) summarize — підсумкові показники (hook).
 * Конкретний звіт реалізує лише ті кроки, якими він відрізняється.
 */
export abstract class AbstractReport<TRaw> {
  abstract readonly type: string;

  /** Шаблонний метод. Підкласи його не перевизначають. */
  generate(input: Partial<ReportParams>): ReportResult {
    const params = this.normalize(input);
    const raw = this.fetch(params);
    const rows = this.aggregate(raw, params);
    return {
      type: this.type,
      title: this.title(params),
      params: { ...params, ...this.extraParams() },
      columns: this.columns(),
      rows,
      summary: this.summarize(rows, raw, params),
      generatedAt: nowLocal(),
    };
  }

  // Кроки, які реалізують підкласи
  protected abstract title(params: ReportParams): string;
  protected abstract columns(): ReportColumn[];
  protected abstract fetch(params: ReportParams): TRaw[];
  protected abstract aggregate(raw: TRaw[], params: ReportParams): ReportRow[];

  // Hook-методи з типовою поведінкою
  /** Типовий період: останні 30 днів. */
  protected normalize(input: Partial<ReportParams>): ReportParams {
    const today = toDateString(new Date());
    const to = input.to || today;
    const from = input.from || addDays(to, -29);
    if (!isValidDate(from) || !isValidDate(to)) throw new ValidationError('Дати звіту мають бути у форматі YYYY-MM-DD');
    if (from > to) throw new ValidationError('Початок періоду не може бути пізніше за кінець');
    return { from, to };
  }

  protected summarize(_rows: ReportRow[], _raw: TRaw[], _params: ReportParams): ReportResult['summary'] {
    return [];
  }

  protected extraParams(): Record<string, unknown> {
    return {};
  }
}
