import { Module } from '@nestjs/common';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { AuditListeners } from './listeners/audit.listeners';
import { AUDIT_LOGS_REPOSITORY } from './repositories/audit-logs.repository';
import { InMemoryAuditLogsRepository } from './repositories/in-memory-audit-logs.repository';

@Module({
  controllers: [AuditController],
  providers: [
    AuditService,
    AuditListeners,
    { provide: AUDIT_LOGS_REPOSITORY, useClass: InMemoryAuditLogsRepository },
  ],
})
export class AuditModule {}
