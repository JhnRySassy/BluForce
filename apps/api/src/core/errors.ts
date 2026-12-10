/** Error hierarchy: every expected failure maps to an HTTP status and a stable code the clients can switch on. */
export abstract class AppError extends Error {
  abstract readonly status: number;
  abstract readonly code: string;
  constructor(
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
export class ValidationError extends AppError {
  readonly status = 400;
  readonly code = "validation_error";
}
export class UnauthorizedError extends AppError {
  readonly status = 401;
  readonly code = "unauthorized";
}
export class MfaRequiredError extends AppError {
  readonly status = 401;
  readonly code = "mfa_required";
}
export class ForbiddenError extends AppError {
  readonly status = 403;
  readonly code = "forbidden";
}
export class NotFoundError extends AppError {
  readonly status = 404;
  readonly code = "not_found";
  constructor(entity: string) {
    super(`${entity} not found.`);
  }
}
export class ConflictError extends AppError {
  readonly status = 409;
  readonly code = "conflict";
}
export class BusinessRuleError extends AppError {
  readonly status = 422;
  constructor(
    public readonly code: string,
    message: string,
    details?: unknown,
  ) {
    super(message, details);
  }
}
export class ExternalServiceError extends AppError {
  readonly status = 502;
  readonly code = "external_service_error";
}

export function assertFound<T>(value: T | null | undefined, entity: string): T {
  if (value === null || value === undefined) throw new NotFoundError(entity);
  return value;
}
