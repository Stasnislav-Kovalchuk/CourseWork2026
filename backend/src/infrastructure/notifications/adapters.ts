import type { Transporter } from 'nodemailer';
import type { NotificationChannel, OutgoingMessage } from './NotificationChannel';

/**
 * Патерн Adapter (GoF).
 * У поштової бібліотеки і SMS-шлюзу різні, несумісні API.
 * Адаптери зводять їх до одного інтерфейсу NotificationChannel,
 * тому решта системи не залежить від конкретного провайдера.
 */

/** E-mail: адаптує бібліотеку nodemailer (Adaptee = Transporter). */
export class EmailChannelAdapter implements NotificationChannel {
  readonly type = 'EMAIL' as const;

  constructor(
    private readonly transporter: Transporter,
    private readonly from: string,
  ) {}

  async send(message: OutgoingMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.body,
    });
  }
}

/** Формат запиту стороннього SMS-провайдера. */
export interface SmsGatewayRequest {
  msisdn: string; // номер у форматі 380XXXXXXXXX, без «+»
  text: string;
  alphaName: string; // ім'я відправника
}

export interface SmsGatewayResponse {
  code: number; // 0 — успіх
  messageId?: string;
  error?: string;
}

/**
 * Імітація SDK стороннього SMS-шлюзу (Adaptee).
 * У реальній системі тут був би HTTP-клієнт провайдера. Інтерфейс навмисно
 * не схожий на NotificationChannel: інші назви методів і полів, код відповіді замість винятку.
 */
export class ThirdPartySmsGateway {
  private counter = 0;

  async transmit(request: SmsGatewayRequest): Promise<SmsGatewayResponse> {
    if (!/^380\d{9}$/.test(request.msisdn)) {
      return { code: 21, error: `Invalid MSISDN ${request.msisdn}` };
    }
    this.counter += 1;
    console.log(`[SMS -> ${request.msisdn}] ${request.alphaName}: ${request.text}`);
    return { code: 0, messageId: `sms-${Date.now()}-${this.counter}` };
  }
}

/** SMS: адаптує ThirdPartySmsGateway до NotificationChannel. */
export class SmsChannelAdapter implements NotificationChannel {
  readonly type = 'SMS' as const;

  constructor(
    private readonly gateway: ThirdPartySmsGateway,
    private readonly alphaName = 'MedBook',
  ) {}

  async send(message: OutgoingMessage): Promise<void> {
    const response = await this.gateway.transmit({
      msisdn: SmsChannelAdapter.normalizePhone(message.to),
      text: `${message.subject}. ${message.body}`.slice(0, 480),
      alphaName: this.alphaName,
    });
    if (response.code !== 0) {
      throw new Error(`SMS gateway error ${response.code}: ${response.error ?? 'unknown'}`);
    }
  }

  /** '+38 (067) 123-45-67' -> '380671234567', '0671234567' -> '380671234567' */
  static normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.length === 10 && digits.startsWith('0')) return `38${digits}`;
    return digits;
  }
}
