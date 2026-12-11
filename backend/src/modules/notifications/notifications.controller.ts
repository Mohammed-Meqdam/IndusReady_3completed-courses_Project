import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelopeResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
  CurrentUser,
} from '@common/decorators';
import type { AuthUser } from '@shared/interfaces';
import {
  ListNotificationsQueryDto,
  MarkAllReadResultDto,
  NotificationResponseDto,
  UnreadCountDto,
} from './dto/notification.dto';
import { NotificationsService } from './notifications.service';

const AUTH_ERRORS = ['UNAUTHENTICATED', 'TOKEN_INVALID', 'ACCOUNT_SUSPENDED'] as const;

/** The caller's own in-app notifications (every role). */
@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'My notifications, newest first' })
  @ApiPaginatedResponse(NotificationResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  list(@CurrentUser() user: AuthUser, @Query() q: ListNotificationsQueryDto) {
    return this.notifications.list(user, q.unreadOnly ?? false, q.page, q.limit);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Number of unread notifications (for the bell badge)' })
  @ApiEnvelopeResponse(UnreadCountDto)
  @ApiErrorResponses(...AUTH_ERRORS)
  unreadCount(@CurrentUser() user: AuthUser): Promise<UnreadCountDto> {
    return this.notifications.unreadCount(user);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark all my notifications read' })
  @ApiEnvelopeResponse(MarkAllReadResultDto)
  @ApiErrorResponses(...AUTH_ERRORS)
  markAllRead(@CurrentUser() user: AuthUser): Promise<MarkAllReadResultDto> {
    return this.notifications.markAllRead(user);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark one notification read (idempotent)' })
  @ApiNoContentResponse({ description: 'Marked read' })
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  markRead(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.notifications.markRead(user, id);
  }
}
