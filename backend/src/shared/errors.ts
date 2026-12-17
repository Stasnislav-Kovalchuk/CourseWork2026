/** Базова помилка застосунку. status — HTTP-код, який поверне REST API. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400,
    public readonly code: string = 'BAD_REQUEST',
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** Порушення бізнес-правила: недопустимий перехід стану, зайнятий слот тощо. */
export class DomainError extends AppError {
  constructor(message: string) {
    super(message, 409, 'DOMAIN_RULE');
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION');
  }
}

export class NotFoundError extends AppError {
  constructor(what: string) {
    super(`${what} не знайдено`, 404, 'NOT_FOUND');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Потрібна автентифікація') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Недостатньо прав для цієї дії') {
    super(message, 403, 'FORBIDDEN');
  }
}
