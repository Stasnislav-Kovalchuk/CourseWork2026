import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import type { Specialization } from '../../api/types';
import { DataState, PageHeader, useAsync, useToast } from '../../components/ui';

export function AdminSpecializationsPage() {
  const toast = useToast();
  const list = useAsync(() => api.get<Specialization[]>('/specializations'), []);
  const [editing, setEditing] = useState<Specialization | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/admin/specializations/${editing.id}`, form);
      else await api.post('/admin/specializations', form);
      toast(editing ? 'Збережено' : 'Спеціалізацію додано');
      setEditing(null);
      setForm({ name: '', description: '' });
      list.reload();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Спеціалізації" subtitle="Довідник медичних спеціальностей. Спеціалізацію не видаляємо, бо на неї посилаються лікарі та історія прийомів" />
      <div className="grid grid-2 align-start">
        <DataState loading={list.loading} error={list.error}>
          <div className="card table-card">
            <table className="table">
              <thead>
                <tr>
                  <th>Назва</th>
                  <th>Активних лікарів</th>
                  <th className="right">Дії</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong>
                      <div className="small muted">{s.description}</div>
                    </td>
                    <td>{s.doctorsCount}</td>
                    <td className="right nowrap">
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={() => {
                          setEditing(s);
                          setForm({ name: s.name, description: s.description });
                        }}
                      >
                        Редагувати
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>
        <form className="card" onSubmit={submit}>
          <h2>{editing ? `Редагування: ${editing.name}` : 'Нова спеціалізація'}</h2>
          <label className="field">
            <span>Назва</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
          <label className="field">
            <span>Опис</span>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <div className="row gap">
            <button className="btn btn-primary">{editing ? 'Зберегти' : 'Додати'}</button>
            {editing && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setEditing(null);
                  setForm({ name: '', description: '' });
                }}
              >
                Скасувати
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  );
}
