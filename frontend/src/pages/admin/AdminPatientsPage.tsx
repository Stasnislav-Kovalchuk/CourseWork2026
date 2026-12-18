import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import type { Patient } from '../../api/types';
import { DataState, Modal, PageHeader, useAsync, useToast } from '../../components/ui';
import { DatePicker, todayDate } from '../../components/DatePicker';
import { NOTIFY_LABELS, formatDateShort } from '../../utils/format';

export function AdminPatientsPage() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const list = useAsync(() => api.get<Patient[]>('/admin/patients'), []);
  const [editing, setEditing] = useState<Patient | null>(null);
  // Пацієнтів у клініці сотні, а не мільйони, тому пошук робимо на клієнті без окремого API.
  const q = query.trim().toLowerCase();
  const items = (list.data ?? []).filter(
    (p) => !q || p.fullName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || (p.phone ?? '').includes(q),
  );

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing) return;
    const f = new FormData(e.currentTarget);
    try {
      await api.put(`/admin/patients/${editing.id}`, {
        fullName: f.get('fullName'),
        phone: f.get('phone'),
        birthDate: f.get('birthDate'),
        notifyPreference: f.get('notifyPreference'),
      });
      toast('Дані пацієнта оновлено');
      setEditing(null);
      list.reload();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Пацієнти" subtitle={list.data ? `Знайдено: ${items.length} з ${list.data.length}` : undefined} />
      <form
        className="search card"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search);
        }}
      >
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Пошук за ПІБ, e-mail або телефоном" />
        <button className="btn btn-ghost">Знайти</button>
      </form>
      <DataState loading={list.loading} error={list.error} empty={items.length === 0} emptyText="Пацієнтів не знайдено">
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Пацієнт</th>
                <th>Телефон</th>
                <th>Дата народження</th>
                <th>Нагадування</th>
                <th className="right">Дії</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.fullName}</strong>
                    <div className="small muted">{p.email}</div>
                  </td>
                  <td className="nowrap">{p.phone}</td>
                  <td>{formatDateShort(p.birthDate)}</td>
                  <td>{NOTIFY_LABELS[p.notifyPreference]}</td>
                  <td className="right nowrap">
                    <button className="btn btn-sm btn-ghost" onClick={() => setEditing(p)}>
                      Редагувати
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
      {editing && (
        <Modal title="Редагування пацієнта" onClose={() => setEditing(null)}>
          <form onSubmit={save}>
            <label className="field">
              <span>ПІБ</span>
              <input name="fullName" defaultValue={editing.fullName} required />
            </label>
            <div className="row gap">
              <label className="field grow">
                <span>Телефон</span>
                <input name="phone" defaultValue={editing.phone ?? ''} required />
              </label>
              <label className="field grow">
                <span>Дата народження</span>
                <DatePicker name="birthDate" defaultValue={editing.birthDate} required min="1900-01-01" max={todayDate()} startView="years" initialYear={1995} showToday={false} placeholder="Оберіть дату" />
              </label>
            </div>
            <label className="field">
              <span>Канал нагадувань</span>
              <select name="notifyPreference" defaultValue={editing.notifyPreference}>
                {Object.entries(NOTIFY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                Скасувати
              </button>
              <button className="btn btn-primary">Зберегти</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
