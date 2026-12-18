import { useState } from 'react';
import { api } from '../../api/client';
import type { ReportResult } from '../../api/types';
import { DataState, PageHeader, StatCard, useAsync, useToast } from '../../components/ui';
import { DatePicker } from '../../components/DatePicker';
import { addDays, formatDateTime, today } from '../../utils/format';
import { ReportChart } from './ReportChart';

const REPORTS = [
  { type: 'appointments-count', label: 'Кількість прийомів', groupings: ['day', 'month', 'doctor'] },
  { type: 'doctor-workload', label: 'Завантаженість лікарів', groupings: [] },
  { type: 'new-patients', label: 'Динаміка нових пацієнтів', groupings: ['day', 'month'] },
] as const;
const GROUP_LABEL: Record<string, string> = { day: 'за днями', month: 'за місяцями', doctor: 'за лікарями' };

export function AdminReportsPage() {
  const toast = useToast();
  const [type, setType] = useState<(typeof REPORTS)[number]['type']>('appointments-count');
  const [groupBy, setGroupBy] = useState('day');
  const [from, setFrom] = useState(addDays(today(), -29));
  const [to, setTo] = useState(today());
  const def = REPORTS.find((r) => r.type === type)!;
  const effectiveGroup = (def.groupings as readonly string[]).includes(groupBy) ? groupBy : (def.groupings[0] ?? 'day');
  const report = useAsync(
    () => api.get<ReportResult>(`/admin/reports/${type}`, { from, to, groupBy: effectiveGroup }),
    [type, effectiveGroup, from, to],
  );

  const exportCsv = () =>
    api
      .download(`/admin/reports/${type}`, { from, to, groupBy: effectiveGroup, format: 'csv' }, `${type}-${from}_${to}.csv`)
      .catch((e: Error) => toast(e.message, 'error'));

  const preset = (days: number) => {
    setTo(today());
    setFrom(addDays(today(), -days + 1));
  };

  return (
    <>
      <PageHeader title="Звіти" subtitle="Аналітика роботи клініки за обраний період" actions={<button className="btn btn-ghost" onClick={exportCsv}>Експорт CSV</button>} />
      <div className="tabs">
        {REPORTS.map((r) => (
          <button key={r.type} className={type === r.type ? 'active' : ''} onClick={() => setType(r.type)}>
            {r.label}
          </button>
        ))}
      </div>
      <div className="filters card">
        <label className="field inline">
          <span>З</span>
          <DatePicker value={from} onChange={setFrom} max={to} />
        </label>
        <label className="field inline">
          <span>По</span>
          <DatePicker value={to} onChange={setTo} min={from} />
        </label>
        <div className="chips">
          <button className="chip" onClick={() => preset(7)}>7 днів</button>
          <button className="chip" onClick={() => preset(30)}>30 днів</button>
          <button className="chip" onClick={() => preset(90)}>90 днів</button>
          <button className="chip" onClick={() => preset(240)}>8 місяців</button>
        </div>
        {def.groupings.length > 0 && (
          <div className="segmented">
            {def.groupings.map((g) => (
              <label key={g} className={effectiveGroup === g ? 'active' : ''}>
                <input type="radio" checked={effectiveGroup === g} onChange={() => setGroupBy(g)} />
                {GROUP_LABEL[g]}
              </label>
            ))}
          </div>
        )}
      </div>

      <DataState loading={report.loading} error={report.error}>
        {report.data && (
          <>
            <div className="grid grid-4 stats-row">
              {report.data.summary.map((s) => (
                <StatCard key={s.label} label={s.label} value={s.value} />
              ))}
            </div>
            <div className="card">
              <h2>{report.data.title}</h2>
              <p className="small muted">
                Період: {report.data.params.from} — {report.data.params.to} · сформовано {formatDateTime(report.data.generatedAt)}
              </p>
              <ReportChart report={report.data} />
            </div>
            <div className="card table-card">
              <table className="table">
                <thead>
                  <tr>
                    {report.data.columns.map((c) => (
                      <th key={c.key}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.data.rows.map((r, i) => (
                    <tr key={i}>
                      {report.data!.columns.map((c) => (
                        <td key={c.key}>{r[c.key]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </DataState>
    </>
  );
}
