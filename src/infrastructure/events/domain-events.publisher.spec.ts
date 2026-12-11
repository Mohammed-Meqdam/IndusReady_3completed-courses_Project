import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainEvent } from '@shared/events';
import { DomainEventsPublisher } from './domain-events.publisher';

describe('DomainEventsPublisher', () => {
  it('emits the payload stamped with occurredAt and actorId', async () => {
    const emitter = new EventEmitter2();
    const received: unknown[] = [];
    emitter.on(DomainEvent.COMPANY_VERIFIED, (e) => received.push(e));

    await new DomainEventsPublisher(emitter).publish(
      DomainEvent.COMPANY_VERIFIED,
      { companyId: 'c1', ownerUserId: 'u1' },
      { actorId: 'admin-1' },
    );

    expect(received).toEqual([
      { companyId: 'c1', ownerUserId: 'u1', actorId: 'admin-1', occurredAt: expect.any(String) },
    ]);
  });

  it('defaults actorId to null for system events', async () => {
    const emitter = new EventEmitter2();
    const spy = jest.spyOn(emitter, 'emitAsync');
    await new DomainEventsPublisher(emitter).publish(DomainEvent.USER_RESTORED, { userId: 'u1' });
    expect(spy).toHaveBeenCalledWith('user.restored', expect.objectContaining({ actorId: null }));
  });
});
