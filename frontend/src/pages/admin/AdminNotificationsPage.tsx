import { useState } from 'react';
import { api } from '../../api/client';
import type { AuditItem, NotificationItem } from '../../api/types';
import { DataState, PageHeader, useAsync, useToast } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

const EVENT_LABELS: Record<string, string> = {
  PATIENT_REGISTERED: 'Реєстрація пацієнта',
  APPOINTMENT_BOOKED: 'Новий запис',
  APPOINTMENT_CONFIRMED: 'Підтвердження',
  APPOINTMENT_CANCELLED: 'Скасування',
  APPOINTMENT_COMPLETED: 'Прийом завершено',
  APPOINTMENT_NO_SHOW: 'Неявка',
  APPOINTMENT_REMINDER_SENT: 'Нагадування',
};

/** details у журналі зберігаються як JSON; показуємо їх як «ключ: значення». */
function formatDetails(details: string): string {
  try {
    return Object.entries(JSON.parse(details) as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' · ');
  } catch {
    return details;
  }
}

export function AdminNotificationsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<'notifications' | 'audit'>('notifications');
  const notifications = useAsync(() => api.get<NotificationItem[]>('/admin/notifications'), []);
  const audit = useAsync(() => api.get<AuditItem[]>('/admin/audit'), []);
  const [running, setRunning] = useState(false);

  const runReminders = async () => {
    setRunning(true);
    try {
      const res = await api.post<{ sent: number }>('/admin/reminders/run');
      toast(res.sent ? `Надіслано нагадувань: ${res.sent}` : 'Нових нагадувань немає — усі вже надіслані', 'info');
      notifications.reload();
      audit.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Сповіщення та журнал подій"
        subtitle="Нагадування надсилаються автоматично щохвилини за 24 год до прийому"
        actions={
          <button className="btn btn-primary" onClick={runReminders} disabled={running}>
            Запустити розсилку нагадувань
          </button>
        }
      />
      <div className="tabs">
        <button className={tab === 'notifications' ? 'active' : ''} onClick={() => setTab('notifications')}>
          Надіслані сповіщення
        </button>
        <button className={tab === 'audit' ? 'active' : ''} onClick={() => setTab('audit')}>
          Журнал подій (Observer)
        </button>
      </div>
      {tab === 'notifications' ? (
        <DataState loading={notifications.loading} error={notifications.error} empty={notifications.data?.length === 0}>
          <div className="card table-card">
            <table className="table">
              <thead>
                <tr>
                  <th>Час</th>
                  <th>Канал</th>
                  <th>Отримувач</th>
                  <th>Повідомлення</th>
                  <th>Статус</th>
                </tr>
              </thead>
              <tbody>
                {notifications.data?.map((n) => (
                  <tr key={n.id}>
                    <td className="nowrap small">{formatDateTime(n.createdAt)}</td>
                    <td>
                      <span className={`channel channel-${n.channel.toLowerCase()}`}>{n.channel === 'EMAIL' ? 'E-mail' : 'SMS'}</span>
                    </td>
                    <td>
                      {n.userName}
                      <div className="small muted">{n.recipient}</div>
                    </td>
                    <td>
                      <strong>{n.subject}</strong>
                      <div className="small muted clamp">{n.body}</div>
                    </td>
                    <td>{n.status === 'SENT' ? <span className="badge badge-confirmed">Надіслано</span> : <span className="badge badge-no_show">Помилка</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>
      ) : (
        <DataState loading={audit.loading} error={audit.error} empty={audit.data?.length === 0}>
          <div className="card table-card">
            <table className="table">
              <thead>
                <tr>
                  <th>Час</th>
                  <th>Подія</th>
                  <th>Об’єкт</th>
                  <th>Деталі</th>
                </tr>
              </thead>
              <tbody>
                {audit.data?.map((a) => (
                  <tr key={a.id}>
                    <td className="nowrap small">{formatDateTime(a.createdAt)}</td>
                    <td>
                      <span className="pill">{EVENT_LABELS[a.eventType] ?? a.eventType}</span>
                    </td>
                    <td>{a.entityId ? `#${a.entityId}` : '—'}</td>
                    <td className="small mono">{formatDetails(a.details)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>
      )}
    </>
  );
}
