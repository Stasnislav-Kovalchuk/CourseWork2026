import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import type { Doctor, Specialization, WorkingHours } from '../../api/types';
import { Avatar, DataState, Modal, PageHeader, useAsync, useToast } from '../../components/ui';
import { WEEKDAYS, WEEKDAYS_SHORT, WEEK_ORDER } from '../../utils/format';

type DoctorForm = {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  specializationId: number;
  bio: string;
  experienceYears: number;
  slotMinutes: number;
  isActive: boolean;
  workingHours: WorkingHours[];
};

const emptyForm = (specId: number): DoctorForm => ({
  fullName: '',
  email: '',
  password: '',
  phone: '',
  specializationId: specId,
  bio: '',
  experienceYears: 0,
  slotMinutes: 30,
  isActive: true,
  workingHours: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startTime: '09:00', endTime: '17:00' })),
});

const scheduleSummary = (hours: WorkingHours[] = []) =>
  WEEK_ORDER.filter((d) => hours.some((h) => h.weekday === d))
    .map((d) => {
      const h = hours.find((x) => x.weekday === d)!;
      return `${WEEKDAYS_SHORT[d]} ${h.startTime}–${h.endTime}`;
    })
    .join(', ') || 'не задано';

export function AdminDoctorsPage() {
  const toast = useToast();
  const doctors = useAsync(() => api.get<Doctor[]>('/admin/doctors'), []);
  const specs = useAsync(() => api.get<Specialization[]>('/specializations'), []);
  const [editing, setEditing] = useState<{ id: number | null; form: DoctorForm } | null>(null);

  const openNew = () => setEditing({ id: null, form: emptyForm(specs.data?.[0]?.id ?? 1) });
  const openEdit = (d: Doctor) =>
    setEditing({
      id: d.id,
      form: {
        fullName: d.fullName,
        email: d.email,
        password: '',
        phone: d.phone ?? '',
        specializationId: d.specializationId,
        bio: d.bio,
        experienceYears: d.experienceYears,
        slotMinutes: d.slotMinutes,
        isActive: d.isActive,
        workingHours: d.workingHours ?? [],
      },
    });

  const [deactivating, setDeactivating] = useState<Doctor | null>(null);

  /** Лікаря не видаляємо, а деактивуємо: його історія прийомів потрібна пацієнтам і звітам. */
  const deactivate = async () => {
    if (!deactivating) return;
    try {
      await api.patch(`/admin/doctors/${deactivating.id}/deactivate`);
      toast('Лікаря деактивовано');
      doctors.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setDeactivating(null);
    }
  };

  return (
    <>
      <PageHeader title="Лікарі" subtitle="Профілі лікарів і робочий розклад" actions={<button className="btn btn-primary" onClick={openNew}>+ Додати лікаря</button>} />
      <DataState loading={doctors.loading} error={doctors.error}>
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Лікар</th>
                <th>Спеціалізація</th>
                <th>Слот</th>
                <th>Графік</th>
                <th>Статус</th>
                <th className="right">Дії</th>
              </tr>
            </thead>
            <tbody>
              {doctors.data?.map((d) => (
                <tr key={d.id} className={d.isActive ? '' : 'row-muted'}>
                  <td>
                    <div className="row gap-sm">
                      <Avatar name={d.fullName} size={36} />
                      <div>
                        <strong>{d.fullName}</strong>
                        <div className="small muted">{d.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>{d.specializationName}</td>
                  <td>{d.slotMinutes} хв</td>
                  <td className="small">{scheduleSummary(d.workingHours)}</td>
                  <td>{d.isActive ? <span className="badge badge-confirmed">Приймає</span> : <span className="badge badge-cancelled">Неактивний</span>}</td>
                  <td className="right nowrap">
                    <button className="btn btn-sm btn-ghost" onClick={() => openEdit(d)}>
                      Редагувати
                    </button>
                    {d.isActive && (
                      <button className="btn btn-sm btn-danger-ghost" onClick={() => setDeactivating(d)}>
                        Деактивувати
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
      {deactivating && (
        <Modal title="Деактивувати лікаря?" onClose={() => setDeactivating(null)}>
          <p>
            {deactivating.fullName} зникне з каталогу, і до нього не можна буде записатися. Історія прийомів збережеться. Якщо в лікаря є
            майбутні записи, система попросить спершу їх скасувати.
          </p>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => setDeactivating(null)}>
              Залишити
            </button>
            <button className="btn btn-danger" onClick={deactivate}>
              Деактивувати
            </button>
          </div>
        </Modal>
      )}
      {editing && (
        <DoctorEditor
          initial={editing}
          specs={specs.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            doctors.reload();
          }}
        />
      )}
    </>
  );
}

function DoctorEditor({ initial, specs, onClose, onSaved }: {
  initial: { id: number | null; form: DoctorForm };
  specs: Specialization[];
  onClose(): void;
  onSaved(): void;
}) {
  const toast = useToast();
  const [form, setForm] = useState(initial.form);
  const set = <K extends keyof DoctorForm>(k: K, v: DoctorForm[K]) => setForm({ ...form, [k]: v });
  const toggleDay = (weekday: number) => {
    const has = form.workingHours.some((h) => h.weekday === weekday);
    set('workingHours', has ? form.workingHours.filter((h) => h.weekday !== weekday) : [...form.workingHours, { weekday, startTime: '09:00', endTime: '17:00' }]);
  };
  const setHour = (weekday: number, key: 'startTime' | 'endTime', value: string) =>
    set('workingHours', form.workingHours.map((h) => (h.weekday === weekday ? { ...h, [key]: value } : h)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const payload = { ...form, phone: form.phone || null };
    try {
      if (initial.id) {
        const { email: _email, ...rest } = payload;
        void _email;
        await api.put(`/admin/doctors/${initial.id}`, rest);
      } else {
        await api.post('/admin/doctors', payload);
      }
      toast(initial.id ? 'Зміни збережено' : 'Лікаря додано');
      onSaved();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <Modal title={initial.id ? 'Редагування лікаря' : 'Новий лікар'} onClose={onClose} wide>
      <form onSubmit={submit}>
        <div className="grid grid-2">
          <label className="field">
            <span>ПІБ</span>
            <input value={form.fullName} onChange={(e) => set('fullName', e.target.value)} required />
          </label>
          <label className="field">
            <span>Спеціалізація</span>
            <select value={form.specializationId} onChange={(e) => set('specializationId', Number(e.target.value))}>
              {specs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>E-mail (логін)</span>
            <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} required disabled={!!initial.id} />
          </label>
          <label className="field">
            <span>{initial.id ? 'Новий пароль (залиште порожнім)' : 'Пароль'}</span>
            <input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} required={!initial.id} minLength={6} />
          </label>
          <label className="field">
            <span>Телефон</span>
            <input value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          </label>
          <div className="row gap">
            <label className="field grow">
              <span>Стаж, років</span>
              <input type="number" min={0} value={form.experienceYears} onChange={(e) => set('experienceYears', Number(e.target.value))} />
            </label>
            <label className="field grow">
              <span>Слот, хв</span>
              <select value={form.slotMinutes} onChange={(e) => set('slotMinutes', Number(e.target.value))}>
                {[15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <label className="field">
          <span>Опис</span>
          <textarea rows={2} value={form.bio} onChange={(e) => set('bio', e.target.value)} />
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} /> Лікар приймає пацієнтів
        </label>
        <h3>Робочий розклад</h3>
        <div className="schedule-editor">
          {WEEK_ORDER.map((wd) => {
            const h = form.workingHours.find((x) => x.weekday === wd);
            return (
              <div key={wd} className={`schedule-row ${h ? '' : 'off'}`}>
                <label className="checkbox">
                  <input type="checkbox" checked={!!h} onChange={() => toggleDay(wd)} /> {WEEKDAYS[wd]}
                </label>
                {h ? (
                  <div className="row gap-sm">
                    <input type="time" value={h.startTime} onChange={(e) => setHour(wd, 'startTime', e.target.value)} />
                    <span>—</span>
                    <input type="time" value={h.endTime} onChange={(e) => setHour(wd, 'endTime', e.target.value)} />
                  </div>
                ) : (
                  <span className="muted small">вихідний</span>
                )}
              </div>
            );
          })}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-primary">Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}
