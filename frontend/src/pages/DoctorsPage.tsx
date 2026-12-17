import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Doctor, Specialization } from '../api/types';
import { Avatar, DataState, PageHeader, useAsync } from '../components/ui';
import { pluralize } from '../utils/format';

export function DoctorsPage() {
  const [params, setParams] = useSearchParams();
  const specializationId = params.get('specializationId') ?? '';
  const [search, setSearch] = useState(params.get('search') ?? '');
  const specs = useAsync(() => api.get<Specialization[]>('/specializations'), []);
  const doctors = useAsync(
    () => api.get<Doctor[]>('/doctors', { specializationId, search: params.get('search') }),
    [specializationId, params.get('search')],
  );

  const setSpec = (id: string) => {
    const next = new URLSearchParams(params);
    if (id) next.set('specializationId', id);
    else next.delete('specializationId');
    setParams(next);
  };

  return (
    <>
      <PageHeader title="Лікарі клініки" subtitle="Оберіть спеціаліста, щоб побачити вільний час і записатися" />
      <div className="filters">
        <div className="chips">
          <button className={`chip ${!specializationId ? 'active' : ''}`} onClick={() => setSpec('')}>
            Усі
          </button>
          {specs.data?.map((s) => (
            <button key={s.id} className={`chip ${specializationId === String(s.id) ? 'active' : ''}`} onClick={() => setSpec(String(s.id))}>
              {s.name} <span className="muted">{s.doctorsCount}</span>
            </button>
          ))}
        </div>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            const next = new URLSearchParams(params);
            if (search.trim()) next.set('search', search.trim());
            else next.delete('search');
            setParams(next);
          }}
        >
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Пошук за ПІБ або спеціалізацією" />
          <button className="btn btn-ghost">Знайти</button>
        </form>
      </div>

      <DataState loading={doctors.loading} error={doctors.error} empty={doctors.data?.length === 0} emptyText="Лікарів за цими умовами не знайдено">
        <div className="grid grid-3">
          {doctors.data?.map((d) => (
            <div key={d.id} className="card doctor-card">
              <div className="doctor-card-head">
                <Avatar name={d.fullName} size={56} />
                <div>
                  <h3>{d.fullName}</h3>
                  <span className="pill pill-accent">{d.specializationName}</span>
                </div>
              </div>
              <p className="muted small clamp">{d.bio}</p>
              <dl className="facts">
                <div>
                  <dt>Стаж</dt>
                  <dd>
                    {d.experienceYears} {pluralize(d.experienceYears, 'рік', 'роки', 'років')}
                  </dd>
                </div>
                <div>
                  <dt>Прийом</dt>
                  <dd>{d.slotMinutes} хв</dd>
                </div>
              </dl>
              <Link to={`/doctors/${d.id}`} className="btn btn-primary btn-block">
                Записатися
              </Link>
            </div>
          ))}
        </div>
      </DataState>
    </>
  );
}
