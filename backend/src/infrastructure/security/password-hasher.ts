import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/** Injection token: services depend on the interface, not on argon2. */
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  /** Never throws for a wrong password or a malformed hash: returns false. */
  verify(hash: string, plain: string): Promise<boolean>;
}

/**
 * argon2id (OWASP's first recommendation for password storage) with the
 * library's default cost parameters. Changing parameters later is safe:
 * argon2 stores them inside each hash, so old hashes still verify.
 */
@Injectable()
export class Argon2PasswordHasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }
}
