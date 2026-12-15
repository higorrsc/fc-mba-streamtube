import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { DomainException } from '../exceptions/domain.exception.js';
import type { ApiErrorEnvelope } from '../openapi/api-error-envelope.dto.js';

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (
        status === HttpStatus.SERVICE_UNAVAILABLE &&
        typeof body === 'object' &&
        body !== null &&
        'details' in body
      ) {
        response.status(status).json(body);
        return;
      }
    }

    const envelope = this.toEnvelope(exception);

    response.status(envelope.statusCode).json(envelope);
  }

  private toEnvelope(exception: unknown): ApiErrorEnvelope {
    if (exception instanceof DomainException) {
      return {
        statusCode: exception.statusCode,
        error: exception.code,
        message: exception.message,
      };
    }

    if (exception instanceof ThrottlerException) {
      return {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests',
      };
    }

    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }

    this.logger.error(
      'Unhandled exception',
      exception instanceof Error ? exception.stack : String(exception),
    );

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
    };
  }

  private fromHttpException(exception: HttpException): ApiErrorEnvelope {
    const statusCode = exception.getStatus();
    const body = exception.getResponse();

    if (
      statusCode === HttpStatus.BAD_REQUEST &&
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      Array.isArray(body.message)
    ) {
      return {
        statusCode,
        error: 'VALIDATION_ERROR',
        message: body.message.map(String),
      };
    }

    const message =
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      (typeof body.message === 'string' || Array.isArray(body.message))
        ? body.message
        : exception.message;

    const error = HttpStatus[statusCode] ?? 'HTTP_ERROR';

    return {
      statusCode,
      error,
      message,
    };
  }
}
