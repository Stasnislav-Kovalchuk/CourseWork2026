import { useState } from 'react';
import { api } from '../../api/client';
import type { Appointment, Doctor, Patient } from '../../api/types';
import { SlotPicker, firstWorkingDate } from '../../components/SlotPicker';
import { DatePicker } from '../../components/DatePicker';
import { DataState, Modal, PageHeader, StatusBadge, useAsync, useToast } from '../../components/ui';
import { STATUS_LABELS, addDays, formatDateShort, formatDateTime, formatTime, nowLocal, today } from '../../utils/format';

export function AdminAppointmentsPage() {
  const toast = useToast();
  const [filters, setFilters] = useState({ from: today(), to: addDays(today(), 7), doctorId: '', status: '' });
  const doctors = useAsync(() => api.get<Doctor[]>('/doctors'), []);
  const list = useAsync(
    () =>
      api.get<Appointment[]>('/appointments', {
        from: `${filters.from}T00:00`,
        to: `${addDays(filters.to, 1)}T00:00`,
        doctorId: filters.doctorId,
        status: filters.status,
      }),
    [filters],
  );
  const [creating, setCreating] = useState(false);

  const act = async (a: Appointment, action: 'confirm' | 'cancel') => {
    try {
      if (action === 'cancel') await api.patch(`/appointments/${a.id}/cancel`, { reason: 'Скасовано адміністратором' });
      else await api.patch(`/appointments/${a.id}/status`, { action });
      toast(action === 'cancel' ? 'Запис скасовано' : 'Запис підтверджено');
      list.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Записи на прийом" subtitle={list.data ? `Знайдено: ${list.data.length}` : undefined} actions={<button className="btn btn-primary" onClick={() => setCreating(true)}>+ Записати пацієнта</button>} />
      <div className="filters card">
        <label className="field inline">
          <span>З</span>
          <DatePicker value={filters.from} onChange={(v) => setFilters({ ...filters, from: v })} max={filters.to || undefined} clearable placeholder="Будь-яка" />
        </label>
        <label className="field inline">
          <span>По</span>
          <DatePicker value={filters.to} onChange={(v) => setFilters({ ...filters, to: v })} min={filters.from || undefined} clearable placeholder="Будь-яка" />
        </label>
        <label className="field inline">
          <span>Лікар</span>
          <select value={filters.doctorId} onChange={(e) => setFilters({ ...filters, doctorId: e.target.value })}>
            <option value="">Усі</option>
            {doctors.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName}
              </option>
            ))}
          </select>
        </label>
        <label className="field inline">
          <span>Статус</span>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">Усі</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <DataState loading={list.loading} error={list.error} empty={list.data?.length === 0}>
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Дата і час</th>
                <th>Пацієнт</th>
                <th>Лікар</th>
                <th>Причина</th>
                <th>Статус</th>
                <th className="right">Дії</th>
              </tr>
            </thead>
            <tbody>
              {list.data?.map((a) => (
                <tr key={a.id} className={a.status === 'CANCELLED' ? 'row-muted' : ''}>
                  <td className="nowrap">
                    {formatDateShort(a.startsAt)} <strong>{formatTime(a.startsAt)}</strong>
                  </td>
                  <td>
                    {a.patientName}
                  </td>
                  <td>
                    {a.doctorName}
                    <div className="small muted">{a.specializationName}</div>
                  </td>
                  <td className="small">{a.reason || '—'}</td>
                  <td>
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="right nowrap">
                    {a.status === 'SCHEDULED' && (
                      <button className="btn btn-sm btn-primary" onClick={() => act(a, 'confirm')}>
                        Підтвердити
                      </button>
                    )}
                    {(a.status === 'SCHEDULED' || a.status === 'CONFIRMED') && a.startsAt > nowLocal() && (
                      <button className="btn btn-sm btn-danger-ghost" onClick={() => act(a, 'cancel')}>
                        Скасувати
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
      {creating && (
        <AdminBookingModal
          doctors={doctors.data ?? []}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            list.reload();
          }}
        />
      )}
    </>
  );
}

function AdminBookingModal({ doctors, onClose, onDone }: { doctors: Doctor[]; onClose(): void; onDone(): void }) {
  const toast = useToast();
  const patients = useAsync(() => api.get<Patient[]>('/admin/patients'), []);
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const doctor = useAsync(() => (doctorId ? api.get<Doctor>(`/doctors/${doctorId}`) : Promise.resolve(null)), [doctorId]);
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState<string | null>(null);

  const book = async () => {
    try {
      await api.post('/appointments', { patientId: Number(patientId), doctorId: Number(doctorId), startsAt: slot, reason: 'Запис через реєстратуру' });
      toast('Пацієнта записано');
      onDone();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <Modal title="Запис пацієнта через реєстратуру" onClose={onClose} wide>
      <div className="grid grid-2">
        <label className="field">
          <span>Пацієнт</span>
          <select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">— оберіть —</option>
            {patients.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} ({p.phone})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Лікар</span>
          <select
            value={doctorId}
            onChange={(e) => {
              setDoctorId(e.target.value);
              setDate('');
              setSlot(null);
            }}
          >
            <option value="">— оберіть —</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName} — {d.specializationName}
              </option>
            ))}
          </select>
        </label>
      </div>
      {doctor.data && (
        <SlotPicker
          doctorId={doctor.data.id}
          workingHours={doctor.data.workingHours ?? []}
          date={date || firstWorkingDate(doctor.data.workingHours ?? [])}
          onDateChange={(d) => {
            setDate(d);
            setSlot(null);
          }}
          selected={slot}
          onSelect={setSlot}
        />
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>
          Скасувати
        </button>
        <button className="btn btn-primary" disabled={!patientId || !slot} onClick={book}>
          Записати {slot ? `на ${formatDateTime(slot)}` : ''}
        </button>
      </div>
    </Modal>
  );
}
