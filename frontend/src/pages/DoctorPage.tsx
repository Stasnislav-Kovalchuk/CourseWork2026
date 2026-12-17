import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Appointment, Doctor } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { SlotPicker, firstWorkingDate } from '../components/SlotPicker';
import { Avatar, DataState, useAsync, useToast } from '../components/ui';
import { WEEKDAYS, WEEK_ORDER, formatDate, formatTime, pluralize } from '../utils/format';

export function DoctorPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const doctor = useAsync(() => api.get<Doctor>(`/doctors/${id}`), [id]);
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState<Appointment | null>(null);
  const [slotsVersion, setSlotsVersion] = useState(0);

  useEffect(() => {
    if (doctor.data && !date) setDate(firstWorkingDate(doctor.data.workingHours ?? []));
  }, [doctor.data, date]);

  const book = async () => {
    if (!user) {
      navigate(`/login?next=/doctors/${id}`);
      return;
    }
    if (!slot) return;
    setBusy(true);
    try {
      const created = await api.post<Appointment>('/appointments', { doctorId: Number(id), startsAt: slot, reason });
      setBooked(created);
      toast('Запис створено! Підтвердження надіслано.');
    } catch (e) {
      toast((e as Error).message, 'error');
      setSlot(null);
      setSlotsVersion((v) => v + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DataState loading={doctor.loading} error={doctor.error}>
      {doctor.data && (
        <div className="doctor-layout">
          <aside className="card doctor-profile">
            <Avatar name={doctor.data.fullName} size={88} />
            <h1>{doctor.data.fullName}</h1>
            <span className="pill pill-accent">{doctor.data.specializationName}</span>
            <p className="muted">{doctor.data.bio}</p>
            <dl className="facts facts-col">
              <div>
                <dt>Стаж</dt>
                <dd>
                  {doctor.data.experienceYears} {pluralize(doctor.data.experienceYears, 'рік', 'роки', 'років')}
                </dd>
              </div>
              <div>
                <dt>Тривалість прийому</dt>
                <dd>{doctor.data.slotMinutes} хв</dd>
              </div>
            </dl>
            <h3>Графік роботи</h3>
            <table className="mini-table">
              <tbody>
                {WEEK_ORDER.map((wd) => {
                  const h = doctor.data!.workingHours?.find((x) => x.weekday === wd);
                  return (
                    <tr key={wd} className={h ? '' : 'muted'}>
                      <td>{WEEKDAYS[wd]}</td>
                      <td>{h ? `${h.startTime}–${h.endTime}` : 'вихідний'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </aside>

          <section className="card">
            {booked ? (
              <div className="success-box">
                <div className="success-icon">✓</div>
                <h2>Ви записані на прийом</h2>
                <p>
                  {formatDate(booked.startsAt)} о <strong>{formatTime(booked.startsAt)}</strong>, лікар {booked.doctorName}.
                  <br />
                  Ми надішлемо нагадування за 24 години до візиту.
                </p>
                <div className="row gap">
                  <Link className="btn btn-primary" to="/my/appointments">
                    Мої записи
                  </Link>
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      setBooked(null);
                      setSlot(null);
                      setReason('');
                      setSlotsVersion((v) => v + 1);
                    }}
                  >
                    Записатися ще
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h2>Оберіть дату та час</h2>
                {date && (
                  <SlotPicker
                    key={slotsVersion}
                    doctorId={doctor.data.id}
                    workingHours={doctor.data.workingHours ?? []}
                    date={date}
                    onDateChange={(d) => {
                      setDate(d);
                      setSlot(null);
                    }}
                    selected={slot}
                    onSelect={setSlot}
                  />
                )}
                <label className="field">
                  <span>Причина звернення (необов’язково)</span>
                  <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Наприклад: профілактичний огляд" />
                </label>
                <div className="booking-bar">
                  <div>
                    {slot ? (
                      <>
                        Обрано: <strong>{formatDate(slot)}, {formatTime(slot)}</strong>
                      </>
                    ) : (
                      <span className="muted">Оберіть вільний слот</span>
                    )}
                  </div>
                  <button className="btn btn-primary btn-lg" disabled={!slot || busy || user?.role === 'DOCTOR' || user?.role === 'ADMIN'} onClick={book}>
                    {user ? 'Підтвердити запис' : 'Увійти та записатися'}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </DataState>
  );
}
