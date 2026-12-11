import { ApiProperty } from '@nestjs/swagger';
import { AccountStatus, Role, valuesOf } from '@shared/constants';
import { User } from '../entities/user.entity';

/** Public view of an account. Never contains passwordHash. */
export class UserResponseDto {
  @ApiProperty({ format: 'uuid', example: '00000000-0000-4000-8000-000000000011' })
  id: string;

  @ApiProperty({ example: 'amina.student@indusready.test' })
  email: string;

  @ApiProperty({ enum: valuesOf(Role), example: Role.STUDENT })
  role: Role;

  @ApiProperty({ enum: valuesOf(AccountStatus), example: AccountStatus.ACTIVE })
  status: AccountStatus;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-12-11T10:00:00.000Z',
  })
  lastLoginAt: string | null;

  @ApiProperty({ format: 'date-time', example: '2026-09-01T08:30:00.000Z' })
  createdAt: string;

  /** Explicit mapping (an allow-list) so new entity fields are never leaked by accident. */
  static from(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
