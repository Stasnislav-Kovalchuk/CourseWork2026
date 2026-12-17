import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Specialization } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Icons, SpecIcon } from '../components/illustrations';
import { DataState, useAsync } from '../components/ui';
import { pluralize } from '../utils/format';

/** Базовий шлях сайту: '/' локально, '/CourseWork2026/' на GitHub Pages. */
const BASE = import.meta.env.BASE_URL;

const FEATURES = [
  { icon: Icons.calendar, title: 'Вільний час наживо', text: 'Слоти оновлюються миттєво, подвійний запис неможливий.' },
  { icon: Icons.bell, title: 'Нагадування', text: 'За 24 години до прийому: e-mail, SMS або обидва канали.' },
  { icon: Icons.shield, title: 'Захист даних', text: 'Паролі зберігаються як хеш, доступ до даних — за роллю.' },
  { icon: Icons.chart, title: 'Історія візитів', text: 'Усі прийоми та висновки лікаря в особистому кабінеті.' },
];

export function HomePage() {
  const { user } = useAuth();
  const specs = useAsync(() => api.get<Specialization[]>('/specializations'), []);

  return (
    <>
      <section className="home-hero">
        <div className="home-hero-bg" aria-hidden="true">
          {/* Власне згенероване відео (безшовний цикл 12 с). Градієнт під ним — запасний фон, поки відео вантажиться. */}
          <video className="home-hero-video" autoPlay muted loop playsInline preload="auto" poster={`${BASE}video/hero-poster.jpg`}>
            <source src={`${BASE}video/hero.webm`} type="video/webm" />
            <source src={`${BASE}video/hero.mp4`} type="video/mp4" />
          </video>
        </div>
        <div className="home-hero-inner">
          <div className="home-hero-heading">
            <h1 className="fade-in-up">Запис до лікаря онлайн</h1>
            <span className="helper fade-in-up d2">Без черг і дзвінків — оберіть лікаря та вільний час за хвилину</span>
            {!user && (
              <div className="home-hero-actions fade-in-up d3">
                <Link to="/register" className="btn btn-lg btn-light">
                  Створити акаунт
                </Link>
                <Link to="/login" className="btn btn-lg btn-outline-light">
                  Увійти
                </Link>
              </div>
            )}
          </div>
          <div className="hero-glass fade-in-up d3">
            <div>
              <span>Онлайн-запис</span>
              <b>Цілодобово, 24/7</b>
            </div>
            <div>
              <span>Спеціалізації</span>
              <b>{specs.data?.length ?? '—'} напрямів</b>
            </div>
            <div>
              <span>Нагадування</span>
              <b>E-mail та SMS за добу</b>
            </div>
            <div>
              <span>Кабінети</span>
              <b>Пацієнт · лікар · адміністратор</b>
            </div>
          </div>
        </div>
      </section>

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

      <h2 className="section-title">Спеціалізації</h2>
      <DataState loading={specs.loading} error={specs.error} empty={specs.data?.length === 0}>
        <div className="grid grid-4">
          {specs.data?.map((s) => (
            <Link key={s.id} to={`/doctors?specializationId=${s.id}`} className="card card-link spec-card">
              <SpecIcon name={s.name} />
              <h3>{s.name}</h3>
              <p className="muted small">{s.description}</p>
              <span className="pill">
                {s.doctorsCount} {pluralize(s.doctorsCount, 'лікар', 'лікарі', 'лікарів')}
              </span>
            </Link>
          ))}
        </div>
      </DataState>

      <section className="dark-band">
        <div className="dark-band-inner">
          <h2>Чому MedBook</h2>
          <div className="features">
            {FEATURES.map((f) => (
              <div key={f.title} className="feature">
                <span className="feature-icon">{f.icon}</span>
                <h3>{f.title}</h3>
                <p className="small">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
