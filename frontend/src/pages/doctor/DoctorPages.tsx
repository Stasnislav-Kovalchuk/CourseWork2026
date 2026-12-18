import { useState } from 'react';
import { api } from '../../api/client';
import type { Appointment, AppointmentStatus, Doctor, Patient } from '../../api/types';
import { DataState, Modal, PageHeader, StatCard, StatusBadge, useAsync, useToast } from '../../components/ui';
import { DatePicker } from '../../components/DatePicker';
import { STATUS_LABELS, addDays, formatDate, formatDateShort, formatTime, formatWeekday, nowLocal, today } from '../../utils/format';

type Action = 'confirm' | 'complete' | 'no-show';

/** Доступні дії залежать від стану запису (дзеркало патерна State на бекенді). */
function actionsFor(a: Appointment): Action[] {
  const started = a.startsAt <= nowLocal();
  if (a.status === 'SCHEDULED') return ['confirm'];
  if (a.status === 'CONFIRMED') return started ? ['complete', 'no-show'] : [];
  return [];
}
const ACTION_LABEL: Record<Action, string> = { confirm: 'Підтвердити', complete: 'Завершити', 'no-show': 'Неявка' };
const ACTION_DONE: Record<Action, string> = { confirm: 'Запис підтверджено', complete: 'Прийом завершено', 'no-show': 'Відмічено неявку' };

// ---------------------------------------------------------------- Розклад
export function DoctorSchedulePage() {
  const toast = useToast();
  const [date, setDate] = useState(today());
  const me = useAsync(() => api.get<Doctor>('/me/doctor'), []);
  const list = useAsync(() => api.get<Appointment[]>('/appointments', { from: `${date}T00:00`, to: `${addDays(date, 1)}T00:00` }), [date]);
  const [notesFor, setNotesFor] = useState<Appointment | null>(null);
  const [notes, setNotes] = useState('');
  const [historyFor, setHistoryFor] = useState<number | null>(null);

  const run = async (a: Appointment, action: Action | 'cancel') => {
    try {
      if (action === 'cancel') await api.patch(`/appointments/${a.id}/cancel`, { reason: 'Скасовано лікарем' });
      else await api.patch(`/appointments/${a.id}/status`, { action });
      toast(action === 'cancel' ? 'Запис скасовано' : ACTION_DONE[action]);
      list.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const saveNotes = async () => {
    if (!notesFor) return;
    try {
      await api.patch(`/appointments/${notesFor.id}/notes`, { notes });
      toast('Нотатки збережено');
      setNotesFor(null);
      list.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const items = list.data ?? [];
  const count = (s: AppointmentStatus) => items.filter((a) => a.status === s).length;
  const hours = me.data?.workingHours?.find((h) => h.weekday === new Date(`${date}T00:00`).getDay());

  return (
    <>
      <PageHeader
        title="Мій розклад"
        subtitle={me.data ? `${me.data.fullName} · ${me.data.specializationName} · прийом ${me.data.slotMinutes} хв` : undefined}
        actions={
          <div className="date-nav">
            <button className="btn btn-ghost btn-sm" onClick={() => setDate(addDays(date, -1))}>
              ←
            </button>
            <DatePicker value={date} onChange={(v) => v && setDate(v)} showToday={false} />
            <button className="btn btn-ghost btn-sm" onClick={() => setDate(addDays(date, 1))}>
              →
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setDate(today())}>
              Сьогодні
            </button>
          </div>
        }
      />
      <div className="day-title">
        <h2>
          {formatDate(date)}, <span className="muted">{formatWeekday(date)}</span>
        </h2>
        <span className="pill">{hours ? `Прийом ${hours.startTime}–${hours.endTime}` : 'Вихідний день'}</span>
      </div>
      <div className="grid grid-4 stats-row">
        <StatCard label="Записів на день" value={items.filter((a) => a.status !== 'CANCELLED').length} />
        <StatCard label="Очікують підтвердження" value={count('SCHEDULED')} />
        <StatCard label="Завершено" value={count('COMPLETED')} />
        <StatCard label="Скасовано / неявки" value={count('CANCELLED') + count('NO_SHOW')} />
      </div>

      <DataState loading={list.loading} error={list.error} empty={items.length === 0} emptyText="На цей день записів немає">
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Час</th>
                <th>Пацієнт</th>
                <th>Причина звернення</th>
                <th>Статус</th>
                <th className="right">Дії</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id} className={a.status === 'CANCELLED' ? 'row-muted' : ''}>
                  <td className="nowrap">
                    <strong>{formatTime(a.startsAt)}</strong>–{formatTime(a.endsAt)}
                  </td>
                  <td>
                    <button className="link" onClick={() => setHistoryFor(a.patientId)}>
                      {a.patientName}
                    </button>
                  </td>
                  <td>
                    {a.reason || <span className="muted">—</span>}
                    {a.doctorNotes && <div className="note small">{a.doctorNotes}</div>}
                  </td>
                  <td>
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="right nowrap">
                    {actionsFor(a).map((act) => (
                      <button key={act} className={`btn btn-sm ${act === 'no-show' ? 'btn-ghost' : 'btn-primary'}`} onClick={() => run(a, act)}>
                        {ACTION_LABEL[act]}
                      </button>
                    ))}
                    {(a.status === 'SCHEDULED' || a.status === 'CONFIRMED') && a.startsAt > nowLocal() && (
                      <button className="btn btn-sm btn-danger-ghost" onClick={() => run(a, 'cancel')}>
                        Скасувати
                      </button>
                    )}
                    {a.status !== 'CANCELLED' && (
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={() => {
                          setNotesFor(a);
                          setNotes(a.doctorNotes);
                        }}
                      >
                        Нотатки
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>

      {notesFor && (
        <Modal title={`Нотатки: ${notesFor.patientName}`} onClose={() => setNotesFor(null)}>
          <label className="field">
            <span>Висновок / рекомендації (бачить пацієнт)</span>
            <textarea rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => setNotesFor(null)}>
              Скасувати
            </button>
            <button className="btn btn-primary" onClick={saveNotes}>
              Зберегти
            </button>
          </div>
        </Modal>
      )}
      {historyFor && <PatientHistoryModal patientId={historyFor} onClose={() => setHistoryFor(null)} />}
    </>
  );
}

// ---------------------------------------------------------------- Історія пацієнта (модальне вікно)
function PatientHistoryModal({ patientId, onClose }: { patientId: number; onClose(): void }) {
  const data = useAsync(
    () => api.get<{ patient: Patient; appointments: Appointment[] }>(`/me/doctor/patients/${patientId}/history`),
    [patientId],
  );
  return (
    <Modal title="Історія прийомів пацієнта" onClose={onClose} wide>
      <DataState loading={data.loading} error={data.error}>
        {data.data && (
          <>
            <div className="row gap wrap small">
              <strong>{data.data.patient.fullName}</strong>
              <span>Дата народження: {formatDateShort(data.data.patient.birthDate)}</span>
              <span>{data.data.patient.phone}</span>
              <span>{data.data.patient.email}</span>
            </div>
            <div className="scroll-y">
              <table className="table">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Лікар</th>
                    <th>Статус</th>
                    <th>Висновок</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.data.appointments].reverse().map((a) => (
                    <tr key={a.id}>
                      <td className="nowrap">
                        {formatDateShort(a.startsAt)} {formatTime(a.startsAt)}
                      </td>
                      <td>
                        {a.doctorName}
                        <div className="small muted">{a.specializationName}</div>
                      </td>
                      <td>
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="small">{a.doctorNotes || a.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </DataState>
    </Modal>
  );
}

// ---------------------------------------------------------------- Історія прийомів лікаря
export function DoctorHistoryPage() {
  const [from, setFrom] = useState(addDays(today(), -30));
  const [to, setTo] = useState(today());
  const [status, setStatus] = useState('');
  const [historyFor, setHistoryFor] = useState<number | null>(null);
  const list = useAsync(
    () => api.get<Appointment[]>('/appointments', { from: `${from}T00:00`, to: `${addDays(to, 1)}T00:00`, status }),
    [from, to, status],
  );
  // API віддає записи за зростанням часу; в історії зручніше бачити найновіші зверху.
  const past = (list.data ?? []).filter((a) => a.startsAt <= nowLocal()).reverse();
  return (
    <>
      <PageHeader title="Історія прийомів" subtitle={`Знайдено: ${past.length}`} />
      <div className="filters card">
        <label className="field inline">
          <span>З</span>
          <DatePicker value={from} onChange={setFrom} max={to || undefined} clearable placeholder="Будь-яка" />
        </label>
        <label className="field inline">
          <span>По</span>
          <DatePicker value={to} onChange={setTo} min={from || undefined} clearable placeholder="Будь-яка" />
        </label>
        <label className="field inline">
          <span>Статус</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Усі</option>
            {(['COMPLETED', 'NO_SHOW', 'CANCELLED', 'CONFIRMED', 'SCHEDULED'] as const).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <DataState loading={list.loading} error={list.error} empty={past.length === 0}>
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Дата і час</th>
                <th>Пацієнт</th>
                <th>Причина</th>
                <th>Висновок</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {past.map((a) => (
                <tr key={a.id}>
                  <td className="nowrap">
                    {formatDateShort(a.startsAt)} {formatTime(a.startsAt)}
                  </td>
                  <td>
                    <button className="link" onClick={() => setHistoryFor(a.patientId)}>
                      {a.patientName}
                    </button>
                  </td>
                  <td className="small">{a.reason || '—'}</td>
                  <td className="small">{a.doctorNotes || '—'}</td>
                  <td>
                    <StatusBadge status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
      {historyFor && <PatientHistoryModal patientId={historyFor} onClose={() => setHistoryFor(null)} />}
    </>
  );
}
