import {
  type ArgumentsHost,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import {
  EmailAlreadyExistsException,
  InvalidCredentialsException,
} from '../exceptions/auth.exceptions.js';
import { CsrfContentTypeRequiredException } from '../exceptions/domain.exception.js';
import { DomainExceptionFilter } from './domain-exception.filter.js';

describe('DomainExceptionFilter', () => {
  let filter: DomainExceptionFilter;
  let mockJson: ReturnType<typeof vi.fn>;
  let mockStatus: ReturnType<typeof vi.fn>;
  let mockHost: ArgumentsHost;

  beforeEach(() => {
    filter = new DomainExceptionFilter();
    mockJson = vi.fn();
    mockStatus = vi.fn().mockReturnValue({ json: mockJson });

    mockHost = {
      switchToHttp: () => ({
        getResponse: () => ({ status: mockStatus }),
        getRequest: () => ({ url: '/test', method: 'POST' }),
      }),
      getArgs: () => [],
      getArgByIndex: () => null,
      switchToRpc: () => ({}) as never,
      switchToWs: () => ({}) as never,
      getType: () => 'http',
    } as unknown as ArgumentsHost;
  });

  it('maps DomainException subclasses to their statusCode and code', () => {
    filter.catch(new EmailAlreadyExistsException(), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(409);
    expect(mockJson).toHaveBeenCalledWith({
      statusCode: 409,
      error: 'EMAIL_ALREADY_EXISTS',
      message: 'Email is already registered',
    });

    filter.catch(new InvalidCredentialsException(), mockHost);
    expect(mockStatus).toHaveBeenCalledWith(401);
    expect(mockJson).toHaveBeenLastCalledWith({
      statusCode: 401,
      error: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });

    filter.catch(new CsrfContentTypeRequiredException(), mockHost);
    expect(mockStatus).toHaveBeenCalledWith(415);
    expect(mockJson).toHaveBeenLastCalledWith({
      statusCode: 415,
      error: 'CSRF_CONTENT_TYPE_REQUIRED',
      message: 'Content-Type application/json is required',
    });
  });

  it('maps ValidationPipe 400 BadRequestException to VALIDATION_ERROR', () => {
    const exception = new BadRequestException({
      statusCode: 400,
      message: ['email must be an email'],
      error: 'Bad Request',
    });

    filter.catch(exception, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(400);
    expect(mockJson).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'VALIDATION_ERROR',
      message: ['email must be an email'],
    });
  });

  it('maps ThrottlerException to 429 RATE_LIMIT_EXCEEDED', () => {
    filter.catch(new ThrottlerException(), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(429);
    expect(mockJson).toHaveBeenCalledWith({
      statusCode: 429,
      error: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests',
    });
  });

  it('maps generic HttpException to ApiErrorEnvelope', () => {
    filter.catch(new NotFoundException('Resource missing'), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(404);
    expect(mockJson).toHaveBeenCalledWith({
      statusCode: 404,
      error: 'NOT_FOUND',
      message: 'Resource missing',
    });
  });

  it('maps unknown exceptions to 500 without leaking details', () => {
    filter.catch(new Error('postgres://secret@db:5432/app'), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(500);
    expect(mockJson).toHaveBeenCalledWith({
      statusCode: 500,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
    });
  });
});
