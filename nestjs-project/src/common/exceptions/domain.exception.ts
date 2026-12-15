import { HttpStatus } from '@nestjs/common';

export abstract class DomainException extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class CsrfContentTypeRequiredException extends DomainException {
  readonly code = 'CSRF_CONTENT_TYPE_REQUIRED';
  readonly statusCode = HttpStatus.UNSUPPORTED_MEDIA_TYPE;

  constructor() {
    super('Content-Type application/json is required');
  }
}
