import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

@Injectable()
export class PasswordService {
  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  verify(digest: string, password: string): Promise<boolean> {
    return argon2.verify(digest, password);
  }

  needsRehash(digest: string): boolean {
    return argon2.needsRehash(digest);
  }
}
