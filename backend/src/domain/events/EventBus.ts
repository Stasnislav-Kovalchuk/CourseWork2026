/**
 * Патерн Observer (GoF) — шина доменних подій.
 * Бізнес-логіка лише публікує подію («запис створено»), а хто на неї реагує
 * (сповіщення пацієнту, журнал дій), вирішують підписники.
 * Новий підписник не вимагає змін у коді, що публікує подію (SOLID: Open/Closed).
 *
 * Шина також Singleton: усі частини програми мають бачити одних і тих самих підписників.
 */

export type DomainEventType =
  | 'PATIENT_REGISTERED'
  | 'APPOINTMENT_BOOKED'
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_CANCELLED'
  | 'APPOINTMENT_COMPLETED'
  | 'APPOINTMENT_NO_SHOW'
  | 'APPOINTMENT_REMINDER_SENT';

export interface DomainEvent {
  type: DomainEventType;
  /** id сутності, якої стосується подія (запис або пацієнт). */
  entityId: number;
  /** Хто виконав дію (id користувача), для журналу. */
  actorUserId?: number | null;
  payload?: Record<string, unknown>;
  occurredAt: string;
}

/** Інтерфейс спостерігача. */
export interface EventObserver {
  readonly name: string;
  update(event: DomainEvent): void | Promise<void>;
}

/** '*' — підписка на всі події. */
type Topic = DomainEventType | '*';

export class EventBus {
  private static instance: EventBus | null = null;
  private readonly observers = new Map<Topic, Set<EventObserver>>();

  private constructor() {}

  static getInstance(): EventBus {
    if (!EventBus.instance) EventBus.instance = new EventBus();
    return EventBus.instance;
  }

  subscribe(topic: Topic, observer: EventObserver): void {
    if (!this.observers.has(topic)) this.observers.set(topic, new Set());
    this.observers.get(topic)!.add(observer);
  }

  unsubscribe(topic: Topic, observer: EventObserver): void {
    this.observers.get(topic)?.delete(observer);
  }

  /**
   * Повідомити всіх підписників. Помилка одного з них не зупиняє інших
   * і не скасовує вже збережену операцію.
   */
  /** Прибрати всіх підписників. */
  clear(): void {
    this.observers.clear();
  }

  async publish(event: DomainEvent): Promise<void> {
    const targets = [...(this.observers.get(event.type) ?? []), ...(this.observers.get('*') ?? [])];
    await Promise.all(
      targets.map(async (observer) => {
        try {
          await observer.update(event);
        } catch (err) {
          console.error(`[EventBus] observer "${observer.name}" failed on ${event.type}:`, err);
        }
      }),
    );
  }
}
