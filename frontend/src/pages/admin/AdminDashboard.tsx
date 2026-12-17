import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { AdminStats, ReportResult } from '../../api/types';
import { DataState, PageHeader, StatCard, useAsync } from '../../components/ui';
import { addDays, formatDate, today } from '../../utils/format';
import { ReportChart } from './ReportChart';

export function AdminDashboard() {
  const stats = useAsync(() => api.get<AdminStats>('/admin/stats'), []);
  const daily = useAsync(
    () => api.get<ReportResult>('/admin/reports/appointments-count', { groupBy: 'day', from: addDays(today(), -27), to: addDays(today(), 7) }),
    [],
  );
  const workload = useAsync(() => api.get<ReportResult>('/admin/reports/doctor-workload', { from: addDays(today(), -29), to: today() }), []);
  const patients = useAsync(() => api.get<ReportResult>('/admin/reports/new-patients', { groupBy: 'month', from: addDays(today(), -240), to: today() }), []);

  return (
    <>
      <PageHeader title="Панель адміністратора" subtitle={`Сьогодні ${formatDate(today())}`} />
      <DataState loading={stats.loading} error={stats.error}>
        {stats.data && (
          <div className="grid grid-6 stats-row">
            <StatCard label="Записів сьогодні" value={stats.data.appointmentsToday} />
            <StatCard label="Майбутніх записів" value={stats.data.upcoming} />
            <StatCard label="Пацієнтів" value={stats.data.patients} />
            <StatCard label="Активних лікарів" value={stats.data.doctors} />
            <StatCard label="Спеціалізацій" value={stats.data.specializations} />
            <StatCard label="Надіслано сповіщень" value={stats.data.notificationsSent} />
          </div>
        )}
      </DataState>

      <div className="card">
        <div className="row between">
          <h2>Прийоми по днях: останні 4 тижні та наступний тиждень</h2>
          <Link to="/admin/reports" className="small">
            Усі звіти →
          </Link>
        </div>
        <DataState loading={daily.loading} error={daily.error}>
          {daily.data && <ReportChart report={daily.data} height={280} />}
        </DataState>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2>Завантаженість лікарів за 30 днів</h2>
          <DataState loading={workload.loading} error={workload.error}>
            {workload.data && <ReportChart report={workload.data} height={300} />}
          </DataState>
        </div>
        <div className="card">
          <h2>Нові пацієнти по місяцях</h2>
          <DataState loading={patients.loading} error={patients.error}>
            {patients.data && <ReportChart report={patients.data} height={300} />}
          </DataState>
        </div>
      </div>
    </>
  );
}
