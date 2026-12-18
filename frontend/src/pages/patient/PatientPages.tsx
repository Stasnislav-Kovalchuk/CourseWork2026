import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { Appointment, NotificationItem, Patient } from '../../api/types';
import { DataState, Modal, PageHeader, StatusBadge, useAsync, useToast } from '../../components/ui';
import { DatePicker, todayDate } from '../../components/DatePicker';
import { NOTIFY_LABELS, formatDate, formatDateTime, formatTime, formatWeekday, nowLocal } from '../../utils/format';

// ---------------------------------------------------------------- Мої записи
export function MyAppointmentsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  // API повертає записи за зростанням часу; історію показуємо від найновіших.
  const list = useAsync(() => api.get<Appointment[]>('/appointments'), []);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [reason, setReason] = useState('');
  const now = nowLocal();
  const all = list.data ?? [];
  const items = tab === 'upcoming' ? all.filter((a) => a.endsAt > now) : all.filter((a) => a.endsAt <= now).reverse();

  const cancel = async () => {
    if (!cancelling) return;
    try {
      await api.patch(`/appointments/${cancelling.id}/cancel`, { reason });
      toast('Запис скасовано');
      setCancelling(null);
      setReason('');
      list.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Мої записи"
        subtitle="Майбутні прийоми та історія відвідувань"
        actions={
          <Link to="/doctors" className="btn btn-primary">
            + Новий запис
          </Link>
        }
      />
      <div className="tabs">
        <button className={tab === 'upcoming' ? 'active' : ''} onClick={() => setTab('upcoming')}>
          Майбутні
        </button>
        <button className={tab === 'past' ? 'active' : ''} onClick={() => setTab('past')}>
          Історія
        </button>
      </div>
      <DataState loading={list.loading} error={list.error} empty={items.length === 0} emptyText={tab === 'upcoming' ? 'Немає запланованих прийомів' : 'Історія порожня'}>
        <div className="list">
          {items.map((a) => (
            <div key={a.id} className={`card appt ${a.status === 'CANCELLED' ? 'appt-cancelled' : ''}`}>
              <div className="appt-date">
                <span className="appt-day">{formatTime(a.startsAt)}</span>
                <span className="small">{formatDate(a.startsAt)}</span>
                <span className="small muted">{formatWeekday(a.startsAt)}</span>
              </div>
              <div className="appt-body">
                <div className="row gap-sm wrap">
                  <strong>{a.doctorName}</strong>
                  <span className="pill pill-accent">{a.specializationName}</span>
                  <StatusBadge status={a.status} />
                </div>
                <div className="small muted">
                  {a.reason || 'без зазначення причини'}
                </div>
                {a.doctorNotes && <div className="note">Висновок лікаря: {a.doctorNotes}</div>}
                {a.cancelReason && <div className="small muted">Причина скасування: {a.cancelReason}</div>}
              </div>
              {(a.status === 'SCHEDULED' || a.status === 'CONFIRMED') && a.startsAt > now && (
                <button className="btn btn-danger-ghost" onClick={() => setCancelling(a)}>
                  Скасувати
                </button>
              )}
            </div>
          ))}
        </div>
      </DataState>

      {cancelling && (
        <Modal title="Скасувати запис?" onClose={() => setCancelling(null)}>
          <p>
            {cancelling.doctorName}, {formatDateTime(cancelling.startsAt)}. Слот одразу стане доступним іншим пацієнтам.
          </p>
          <label className="field">
            <span>Причина (необов’язково)</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => setCancelling(null)}>
              Залишити
            </button>
            <button className="btn btn-danger" onClick={cancel}>
              Скасувати запис
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Профіль
export function ProfilePage() {
  const toast = useToast();
  const profile = useAsync(() => api.get<Patient>('/me/profile'), []);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const updated = await api.put<Patient>('/me/profile', {
        fullName: f.get('fullName'),
        phone: f.get('phone'),
        birthDate: f.get('birthDate'),
        notifyPreference: f.get('notifyPreference'),
      });
      profile.setData(updated);
      toast('Профіль збережено');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Мій профіль" subtitle="Контактні дані та налаштування нагадувань" />
      <DataState loading={profile.loading} error={profile.error}>
        {profile.data && (
          <div className="grid grid-2 align-start">
            <form className="card" onSubmit={save}>
              <h2>Особисті дані</h2>
              <label className="field">
                <span>ПІБ</span>
                <input name="fullName" defaultValue={profile.data.fullName} required />
              </label>
              <label className="field">
                <span>E-mail</span>
                <input value={profile.data.email} disabled />
              </label>
              <div className="row gap">
                <label className="field grow">
                  <span>Телефон</span>
                  <input name="phone" defaultValue={profile.data.phone ?? ''} required />
                </label>
                <label className="field grow">
                  <span>Дата народження</span>
                  <DatePicker name="birthDate" defaultValue={profile.data.birthDate} required min="1900-01-01" max={todayDate()} startView="years" initialYear={1995} showToday={false} placeholder="Оберіть дату" />
                </label>
              </div>
              <label className="field">
                <span>Канал нагадувань</span>
                <select name="notifyPreference" defaultValue={profile.data.notifyPreference}>
                  {Object.entries(NOTIFY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn btn-primary">Зберегти</button>
            </form>
            <div className="card">
              <h2>Як працюють нагадування</h2>
              <p className="muted">
                Після запису ви одразу отримуєте підтвердження, а за 24 години до прийому — нагадування. Канал (e-mail, SMS
                або обидва) обирається тут, у профілі.
              </p>
              <p className="muted">Усі надіслані повідомлення видно на сторінці «Сповіщення».</p>
            </div>
          </div>
        )}
      </DataState>
    </>
  );
}

// ---------------------------------------------------------------- Сповіщення
export function NotificationsPage() {
  const list = useAsync(() => api.get<NotificationItem[]>('/me/notifications'), []);
  return (
    <>
      <PageHeader title="Сповіщення" subtitle="Підтвердження записів, нагадування та інші повідомлення" />
      <DataState loading={list.loading} error={list.error} empty={list.data?.length === 0} emptyText="Сповіщень поки немає">
        <div className="list">
          {list.data?.map((n) => (
            <div key={n.id} className="card notification">
              <span className={`channel channel-${n.channel.toLowerCase()}`}>{n.channel === 'EMAIL' ? 'E-mail' : 'SMS'}</span>
              <div className="grow">
                <div className="row between">
                  <strong>{n.subject}</strong>
                  <span className="small muted">{formatDateTime(n.createdAt)}</span>
                </div>
                <div className="small">{n.body}</div>
                <div className="small muted">
                  → {n.recipient} · {n.status === 'SENT' ? 'доставлено' : 'помилка доставки'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </DataState>
    </>
  );
}
