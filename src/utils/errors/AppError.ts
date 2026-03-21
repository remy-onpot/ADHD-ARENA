/**
 * Custom error classes for the application
 */

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'AI_SERVICE_ERROR'
  | 'PERSISTENCE_ERROR'
  | 'RATE_LIMIT_ERROR'
  | 'CIRCULAR_REFERENCE'
  | 'MAX_TURNS_REACHED'
  | 'UNAUTHORIZED'
  | 'INTERNAL_ERROR'
  | 'EVENT_LOOP_ERROR';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  
  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class AIServiceError extends AppError {
  constructor(message: string, originalError?: Error) {
    super('AI_SERVICE_ERROR', message, 502, true);
    if (originalError) {
      this.stack += '\nCaused by: ' + originalError.stack;
    }
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message, 400, true);
  }
}

export class PersistenceError extends AppError {
  constructor(message: string) {
    super('PERSISTENCE_ERROR', message, 500, true);
  }
}

export class EventLoopError extends AppError {
  constructor(message: string) {
    super('EVENT_LOOP_ERROR', message, 500, true);
  }
}
