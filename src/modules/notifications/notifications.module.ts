import { Module } from '@nestjs/common';
import { CompaniesModule } from '@modules/companies/companies.module';
import { OpportunitiesModule } from '@modules/opportunities/opportunities.module';
import { UsersModule } from '@modules/users/users.module';
import { NotificationListeners } from './listeners/notification.listeners';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NOTIFICATIONS_REPOSITORY } from './repositories/notifications.repository';
import { InMemoryNotificationsRepository } from './repositories/in-memory-notifications.repository';

@Module({
  imports: [CompaniesModule, OpportunitiesModule, UsersModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationListeners,
    { provide: NOTIFICATIONS_REPOSITORY, useClass: InMemoryNotificationsRepository },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
