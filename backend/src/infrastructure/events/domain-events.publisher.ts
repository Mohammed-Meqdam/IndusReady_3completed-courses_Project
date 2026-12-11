import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  DomainEventEnvelope,
  DomainEventName,
  DomainEventPayloads,
  EventMeta,
} from '@shared/events';

/**
 * The only way modules emit domain events. It type-checks the payload against
 * the event name and stamps `occurredAt`/`actorId`. Swapping EventEmitter2 for a
 * message queue later means changing only this class.
 *
 * Listeners use `@OnEvent(DomainEvent.X)` and receive a DomainEventEnvelope<X>.
 */
@Injectable()
export class DomainEventsPublisher {
  constructor(private readonly emitter: EventEmitter2) {}

  async publish<K extends DomainEventName>(
    name: K,
    payload: DomainEventPayloads[K],
    meta: Partial<EventMeta> = {},
  ): Promise<void> {
    const envelope = {
      ...payload,
      occurredAt: meta.occurredAt ?? new Date().toISOString(),
      actorId: meta.actorId ?? null,
    } as DomainEventEnvelope<K>;

    // emitAsync waits for async listeners, so a failing side effect is visible in
    // logs/tests instead of disappearing. Listeners must catch their own errors so
    // a broken notification never fails the business action that triggered it.
    await this.emitter.emitAsync(name, envelope);
  }
}
