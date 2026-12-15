import { nowLocal } from '../../shared/time';
import type { AppointmentStatus } from '../types';
import { AppointmentState, stateFromStatus } from './AppointmentState';

export interface AppointmentProps {
  id: number | null;
  patientId: number;
  doctorId: number;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  reason: string;
  doctorNotes: string;
  cancelReason: string;
  reminderSent: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Сутність «Запис на прийом». Це контекст патерна State:
 * дії confirm / complete / cancel / markNoShow передаються поточному стану.
 */
export class Appointment {
  private state: AppointmentState;
  private props: AppointmentProps;

  constructor(props: AppointmentProps) {
    this.props = { ...props };
    this.state = stateFromStatus(props.status);
  }

  get id(): number | null {
    return this.props.id;
  }
  get patientId(): number {
    return this.props.patientId;
  }
  get doctorId(): number {
    return this.props.doctorId;
  }
  get startsAt(): string {
    return this.props.startsAt;
  }
  get endsAt(): string {
    return this.props.endsAt;
  }
  get status(): AppointmentStatus {
    return this.state.status;
  }
  get reason(): string {
    return this.props.reason;
  }
  get doctorNotes(): string {
    return this.props.doctorNotes;
  }
  get cancelReason(): string {
    return this.props.cancelReason;
  }
  get reminderSent(): boolean {
    return this.props.reminderSent;
  }

  isActive(): boolean {
    return this.state.isActive();
  }

  /** Чи перетинається запис з інтервалом [startsAt, endsAt). */
  overlaps(startsAt: string, endsAt: string): boolean {
    return this.props.startsAt < endsAt && startsAt < this.props.endsAt;
  }

  // Дії, які виконує поточний стан
  confirm(): void {
    this.state.confirm(this);
  }
  complete(): void {
    this.state.complete(this);
  }
  markNoShow(): void {
    this.state.markNoShow(this);
  }
  cancel(reason: string): void {
    this.state.cancel(this, reason);
  }

  // Методи, якими користуються об'єкти стану
  transitionTo(next: AppointmentState): void {
    this.state = next;
    this.touch();
  }
  setCancelReason(reason: string): void {
    this.props.cancelReason = reason;
  }

  setNotes(notes: string): void {
    this.props.doctorNotes = notes;
    this.touch();
  }
  markReminderSent(): void {
    this.props.reminderSent = true;
    this.touch();
  }
  assignId(id: number): void {
    this.props.id = id;
  }

  toProps(): AppointmentProps {
    return { ...this.props, status: this.state.status };
  }

  private touch(): void {
    this.props.updatedAt = nowLocal();
  }
}
