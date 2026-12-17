import { config } from '../config';
import type { EventBus } from '../domain/events/EventBus';
import type { AppointmentRepository, PatientRepository } from '../domain/repositories';
import { addMinutes, nowLocal, parseLocal } from '../shared/time';
import type { NotificationService } from './NotificationService';

const formatDateTime = (value: string): string =>
  parseLocal(value).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Планувальник нагадувань.
 * Періодично шукає прийоми в найближчі N годин і надсилає пацієнту нагадування.
 * Запис позначається «нагадування надіслано» лише після успішної доставки,
 * тому якщо пошта чи SMS тимчасово недоступні, наступний прохід спробує знову.
 */
export class ReminderService {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly appointments: AppointmentRepository,
    private readonly patients: PatientRepository,
    private readonly notifications: NotificationService,
    private readonly events: EventBus,
    private readonly hoursBefore = config.reminderHoursBefore,
  ) {}

  /** Один прохід. Повертає кількість доставлених нагадувань. */
  async runOnce(): Promise<number> {
    const now = nowLocal();
    const due = this.appointments.findDueForReminder(now, addMinutes(now, this.hoursBefore * 60));
    let sent = 0;
    for (const appointment of due) {
      const view = this.appointments.findViewById(appointment.id!);
      const patient = this.patients.findById(appointment.patientId);
      if (!view || !patient) continue;

      const delivered = await this.notifications.notifyUser(
        patient.userId,
        'Нагадування про прийом',
        `Нагадуємо: ${formatDateTime(view.startsAt)} у вас прийом у лікаря ${view.doctorName} (${view.specializationName}).`,
      );
      if (delivered === 0) continue; // не доставлено, спробуємо наступного разу

      appointment.markReminderSent();
      this.appointments.save(appointment);
      sent++;
      await this.events.publish({
        type: 'APPOINTMENT_REMINDER_SENT',
        entityId: appointment.id!,
        actorUserId: null,
        payload: { startsAt: appointment.startsAt },
        occurredAt: now,
      });
    }
    return sent;
  }

  start(intervalMs = config.reminderIntervalMs): void {
    if (this.timer) return;
    const tick = () => this.runOnce().catch((err) => console.error('[ReminderService]', err));
    tick();
    this.timer = setInterval(tick, intervalMs);
    this.timer.unref(); // таймер не тримає процес живим
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
