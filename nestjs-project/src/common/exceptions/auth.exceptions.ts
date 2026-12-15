import { HttpStatus } from '@nestjs/common';
import { DomainException } from './domain.exception.js';

export class EmailAlreadyExistsException extends DomainException {
  readonly code = 'EMAIL_ALREADY_EXISTS';
  readonly statusCode = HttpStatus.CONFLICT;

  constructor() {
    super('Email is already registered');
  }
}

export class InvalidConfirmationTokenException extends DomainException {
  readonly code = 'INVALID_CONFIRMATION_TOKEN';
  readonly statusCode = HttpStatus.BAD_REQUEST;

  constructor() {
    super('Invalid or expired confirmation token');
  }
}

export class EmailAlreadyConfirmedException extends DomainException {
  readonly code = 'EMAIL_ALREADY_CONFIRMED';
  readonly statusCode = HttpStatus.CONFLICT;

  constructor() {
    super('Email is already confirmed');
  }
}

export class InvalidCredentialsException extends DomainException {
  readonly code = 'INVALID_CREDENTIALS';
  readonly statusCode = HttpStatus.UNAUTHORIZED;

  constructor() {
    super('Invalid email or password');
  }
}

export class AccountNotConfirmedException extends DomainException {
  readonly code = 'ACCOUNT_NOT_CONFIRMED';
  readonly statusCode = HttpStatus.FORBIDDEN;

  constructor() {
    super('Account email has not been confirmed');
  }
}

export class InvalidRefreshTokenException extends DomainException {
  readonly code = 'INVALID_REFRESH_TOKEN';
  readonly statusCode = HttpStatus.UNAUTHORIZED;

  constructor() {
    super('Invalid or expired refresh token');
  }
}

export class TokenReuseDetectedException extends DomainException {
  readonly code = 'TOKEN_REUSE_DETECTED';
  readonly statusCode = HttpStatus.UNAUTHORIZED;

  constructor() {
    super('Refresh token reuse detected; session revoked');
  }
}

export class InvalidResetTokenException extends DomainException {
  readonly code = 'INVALID_RESET_TOKEN';
  readonly statusCode = HttpStatus.BAD_REQUEST;

  constructor() {
    super('Invalid or expired password reset token');
  }
}
