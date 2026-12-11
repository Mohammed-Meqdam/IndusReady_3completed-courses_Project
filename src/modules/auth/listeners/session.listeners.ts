import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DomainEvent, type DomainEventEnvelope } from '@shared/events';
import { AuthTokensService } from '../tokens/auth-tokens.service';

/**
 * A suspended account is blocked at once by AccountActiveGuard (it reloads the user
 * on every request); revoking the refresh sessions also logs it out everywhere, so
 * restoring the account later doesn't silently revive old sessions.
 */
@Injectable()
export class SessionListeners {
  private readonly logger = new Logger(SessionListeners.name);

  constructor(private readonly tokens: AuthTokensService) {}

  @OnEvent(DomainEvent.USER_SUSPENDED)
  async onUserSuspended(e: DomainEventEnvelope<'user.suspended'>): Promise<void> {
    try {
      await this.tokens.revokeAllForUser(e.userId);
    } catch (err) {
      this.logger.error({ err, userId: e.userId }, 'Could not revoke sessions of a suspended user');
    }
  }
}
