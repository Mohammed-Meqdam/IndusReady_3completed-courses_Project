import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '@common/dto';
import { NotificationEntityType, NotificationType, valuesOf } from '@shared/constants';
import { Notification } from '../entities/notification.entity';

export class ListNotificationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: Boolean, default: false })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  unreadOnly?: boolean;

  @ApiPropertyOptional({ description: 'Ignored: always newest first' })
  declare sort?: string;
}

export class NotificationResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: valuesOf(NotificationType) }) type: NotificationType;
  @ApiProperty({ example: 'Application update' }) title: string;
  @ApiProperty({ example: 'Your application for "Backend Developer Intern" is now SHORTLISTED.' })
  body: string;
  @ApiProperty({
    enum: valuesOf(NotificationEntityType),
    nullable: true,
    description: 'What to open',
  })
  entityType: NotificationEntityType | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) entityId: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) readAt: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt: string;

  static from(n: Notification): NotificationResponseDto {
    return {
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      entityType: n.entityType,
      entityId: n.entityId,
      readAt: n.readAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
    };
  }
}

export class UnreadCountDto {
  @ApiProperty({ example: 3 }) unread: number;
}

export class MarkAllReadResultDto {
  @ApiProperty({ example: 3, description: 'How many were marked read' }) updated: number;
}
