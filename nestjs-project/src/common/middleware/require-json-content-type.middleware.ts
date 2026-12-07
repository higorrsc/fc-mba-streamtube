import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { CsrfContentTypeRequiredException } from '../exceptions/domain.exception.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class RequireJsonContentTypeMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    if (
      STATE_CHANGING_METHODS.has(req.method.toUpperCase()) &&
      !req.is('application/json')
    ) {
      throw new CsrfContentTypeRequiredException();
    }

    next();
  }
}
