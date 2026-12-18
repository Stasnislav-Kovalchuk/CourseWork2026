import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import type { NotifyPreference } from '../api/types';
import { homeFor, useAuth } from '../auth/AuthContext';
import { useToast } from '../components/ui';
import { DatePicker, todayDate } from '../components/DatePicker';

const DEMO = [
  { label: 'Пацієнт', email: 'patient@medbook.ua', password: 'patient123' },
  { label: 'Лікар', email: 'doctor@medbook.ua', password: 'doctor123' },
  { label: 'Адміністратор', email: 'admin@medbook.ua', password: 'admin123' },
];

export function LoginPage() {
  const { login, user } = useAuth();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Після входу повертаємо користувача туди, звідки його відправили на логін (наприклад, на сторінку лікаря).
  if (user) return <Navigate to={next ?? homeFor(user)} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Вхід</h1>
        <p className="muted">Увійдіть, щоб записатися до лікаря або керувати розкладом.</p>
        {error && <div className="alert alert-error">{error}</div>}
        <label className="field">
          <span>E-mail</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
        </label>
        <label className="field">
          <span>Пароль</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        <button className="btn btn-primary btn-block" disabled={busy}>
          Увійти
        </button>
        <p className="small center">
          Немає акаунта? <Link to={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}>Зареєструватися</Link>
        </p>
        <div className="demo-box">
          <span className="small muted">Демо-акаунти:</span>
          <div className="row gap-sm wrap">
            {DEMO.map((d) => (
              <button
                key={d.email}
                type="button"
                className="chip"
                onClick={() => {
                  setEmail(d.email);
                  setPassword(d.password);
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}

export function RegisterPage() {
  const { register, user } = useAuth();
  const [params] = useSearchParams();
  const next = params.get('next');
  const toast = useToast();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '+380',
    birthDate: '',
    password: '',
    notifyPreference: 'EMAIL' as NotifyPreference,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={next ?? homeFor(user)} replace />;
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(form);
      toast('Реєстрація успішна! Ласкаво просимо.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Реєстрація пацієнта</h1>
        {error && <div className="alert alert-error">{error}</div>}
        <label className="field">
          <span>ПІБ</span>
          <input value={form.fullName} onChange={set('fullName')} required placeholder="Прізвище Ім’я По батькові" />
        </label>
        <div className="row gap">
          <label className="field grow">
            <span>Телефон</span>
            <input value={form.phone} onChange={set('phone')} required placeholder="+380XXXXXXXXX" />
          </label>
          <label className="field grow">
            <span>Дата народження</span>
            <DatePicker value={form.birthDate} onChange={(v) => setForm((f) => ({ ...f, birthDate: v }))} required min="1900-01-01" max={todayDate()} startView="years" initialYear={1995} showToday={false} placeholder="Оберіть дату" />
          </label>
        </div>
        <label className="field">
          <span>E-mail</span>
          <input type="email" value={form.email} onChange={set('email')} required />
        </label>
        <label className="field">
          <span>Пароль (мін. 6 символів)</span>
          <input type="password" value={form.password} onChange={set('password')} required minLength={6} />
        </label>
        <fieldset className="field">
          <span>Як надсилати нагадування</span>
          <div className="segmented">
            {(['EMAIL', 'SMS', 'BOTH'] as const).map((v) => (
              <label key={v} className={form.notifyPreference === v ? 'active' : ''}>
                <input type="radio" name="np" checked={form.notifyPreference === v} onChange={() => setForm({ ...form, notifyPreference: v })} />
                {v === 'BOTH' ? 'E-mail і SMS' : v === 'EMAIL' ? 'E-mail' : 'SMS'}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="btn btn-primary btn-block" disabled={busy}>
          Зареєструватися
        </button>
        <p className="small center">
          Уже маєте акаунт? <Link to={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}>Увійти</Link>
        </p>
      </form>
    </div>
  );
}
