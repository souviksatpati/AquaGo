// ═══════════════════════════════════════════
//  AquaGo – Custom HTTP Application Errors
// ═══════════════════════════════════════════

export class AppError extends Error {
  public statusCode: number;
  public status: number;

  constructor(message: string, statusCode: number = 400) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.status = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Conflict: Invalid transition or state collision') {
    super(message, 409);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden: Access denied for your role') {
    super(message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, 404);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string = 'Bad request') {
    super(message, 400);
  }
}
