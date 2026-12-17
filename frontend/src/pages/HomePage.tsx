import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Specialization } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { DataState, useAsync } from '../components/ui';

export function HomePage() {
  const { user } = useAuth();
  const specs = useAsync(() => api.get<Specialization[]>('/specializations'), []);
  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">Онлайн-реєстратура клініки</span>
          <h1>Запис до лікаря без черг і дзвінків</h1>
          <p>
            Оберіть спеціаліста, побачте вільні години в реальному часі та запишіться за хвилину. Ми нагадаємо про прийом
            за добу — e-mail або SMS.
          </p>
          {!user && (
            <div className="hero-actions">
              <Link to="/register" className="btn btn-primary btn-lg">
                Створити акаунт
              </Link>
              <Link to="/login" className="btn btn-ghost btn-lg">
                Увійти
              </Link>
            </div>
          )}
        </div>
        <ol className="steps">
          <li>
            <strong>Оберіть спеціалізацію</strong>
            <span>Терапевт, кардіолог, невролог та інші</span>
          </li>
          <li>
            <strong>Виберіть дату й час</strong>
            <span>Показуємо лише справді вільні слоти</span>
          </li>
          <li>
            <strong>Отримайте підтвердження</strong>
            <span>І нагадування за 24 години до прийому</span>
          </li>
        </ol>
      </section>

      <h2 className="section-title">Спеціалізації</h2>
      <DataState loading={specs.loading} error={specs.error} empty={specs.data?.length === 0}>
        <div className="grid grid-4">
          {specs.data?.map((s) => (
            <div key={s.id} className="card spec-card">
              <h3>{s.name}</h3>
              <p className="muted small">{s.description}</p>
            </div>
          ))}
        </div>
      </DataState>
    </>
  );
}
