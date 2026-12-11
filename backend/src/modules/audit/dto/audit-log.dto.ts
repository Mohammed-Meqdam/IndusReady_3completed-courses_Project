import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '@common/dto';
import { AuditTargetType, valuesOf } from '@shared/constants';
import { DomainEvent, type DomainEventName } from '@shared/events';
import { AuditLog } from '../entities/audit-log.entity';

/** Events the audit log records (see AuditListeners). */
export const AUDITED_ACTIONS: DomainEventName[] = [
  DomainEvent.COMPANY_VERIFIED,
  DomainEvent.COMPANY_REJECTED,
  DomainEvent.USER_SUSPENDED,
  DomainEvent.USER_RESTORED,
  DomainEvent.OPPORTUNITY_MODERATED,
  DomainEvent.REPORT_STATUS_CHANGED,
  DomainEvent.CATEGORY_CREATED,
  DomainEvent.CATEGORY_UPDATED,
];

export class ListAuditLogsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Admin who acted' })
  @IsOptional()
  @IsUUID()
  actorUserId?: string;

  @ApiPropertyOptional({ enum: AUDITED_ACTIONS })
  @IsOptional()
  @IsIn(AUDITED_ACTIONS)
  action?: DomainEventName;

  @ApiPropertyOptional({ enum: valuesOf(AuditTargetType) })
  @IsOptional()
  @IsIn(valuesOf(AuditTargetType))
  targetType?: AuditTargetType;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  targetId?: string;

  @ApiPropertyOptional({ format: 'date-time', description: 'Inclusive' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ format: 'date-time', description: 'Exclusive' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ description: 'Ignored: always newest first' })
  declare sort?: string;
}

export class AuditLogResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) actorUserId: string | null;
  @ApiProperty({ enum: AUDITED_ACTIONS, example: DomainEvent.USER_SUSPENDED })
  action: DomainEventName;
  @ApiProperty({ enum: valuesOf(AuditTargetType) }) targetType: AuditTargetType;
  @ApiProperty({ format: 'uuid' }) targetId: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    example: { reason: 'Repeated spam listings' },
  })
  metadata: Record<string, string>;
  @ApiProperty({ format: 'date-time' }) occurredAt: string;

  static from(l: AuditLog): AuditLogResponseDto {
    return {
      id: l.id,
      actorUserId: l.actorUserId,
      action: l.action,
      targetType: l.targetType,
      targetId: l.targetId,
      metadata: l.metadata,
      occurredAt: l.occurredAt.toISOString(),
    };
  }
}
