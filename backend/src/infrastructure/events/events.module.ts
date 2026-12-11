import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { DomainEventsPublisher } from './domain-events.publisher';

@Global()
@Module({
  imports: [EventEmitterModule.forRoot({ wildcard: false, maxListeners: 20 })],
  providers: [DomainEventsPublisher],
  exports: [DomainEventsPublisher],
})
export class EventsModule {}
