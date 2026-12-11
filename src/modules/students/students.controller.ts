import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelopeResponse, ApiErrorResponses, CurrentUser, Roles } from '@common/decorators';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import {
  AchievementResponseDto,
  CreateAchievementDto,
  StudentProfileViewDto,
  UpdateAchievementDto,
} from './dto/achievement.dto';
import {
  SetSkillsDto,
  StudentProfileResponseDto,
  UpdateStudentProfileDto,
} from './dto/student-profile.dto';
import { StudentsService } from './students.service';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

@ApiTags('students')
@ApiBearerAuth()
@Controller('students')
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Roles(Role.STUDENT)
  @Get('me/profile')
  @ApiOperation({ summary: 'My student profile (with skills)' })
  @ApiEnvelopeResponse(StudentProfileResponseDto)
  @ApiErrorResponses(...AUTH_ERRORS)
  getMyProfile(@CurrentUser() user: AuthUser): Promise<StudentProfileResponseDto> {
    return this.students.getMyProfile(user.id);
  }

  @Roles(Role.STUDENT)
  @Patch('me/profile')
  @ApiOperation({
    summary: 'Update my profile (omit = keep, null = clear)',
    description:
      'profileVisibility: PRIVATE (default) or VERIFIED_COMPANIES (any approved company may view my profile and documents).',
  })
  @ApiEnvelopeResponse(StudentProfileResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  updateMyProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateStudentProfileDto,
  ): Promise<StudentProfileResponseDto> {
    return this.students.updateMyProfile(user.id, dto);
  }

  @Roles(Role.STUDENT)
  @Put('me/skills')
  @ApiOperation({ summary: 'Replace my skills (SKILL category ids, max 30)' })
  @ApiEnvelopeResponse(StudentProfileResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  setMySkills(
    @CurrentUser() user: AuthUser,
    @Body() dto: SetSkillsDto,
  ): Promise<StudentProfileResponseDto> {
    return this.students.setMySkills(user.id, dto.skillIds);
  }

  @Roles(Role.STUDENT)
  @Get('me/achievements')
  @ApiOperation({ summary: 'My achievements, newest first' })
  @ApiEnvelopeResponse(AchievementResponseDto, { isArray: true })
  @ApiErrorResponses(...AUTH_ERRORS)
  listMyAchievements(@CurrentUser() user: AuthUser): Promise<AchievementResponseDto[]> {
    return this.students.listMyAchievements(user.id);
  }

  @Roles(Role.STUDENT)
  @Post('me/achievements')
  @ApiOperation({ summary: 'Add an achievement (max 50)' })
  @ApiEnvelopeResponse(AchievementResponseDto, { status: HttpStatus.CREATED })
  @ApiErrorResponses('VALIDATION_FAILED', 'BUSINESS_RULE_VIOLATION', ...AUTH_ERRORS)
  addAchievement(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAchievementDto,
  ): Promise<AchievementResponseDto> {
    return this.students.addAchievement(user.id, dto);
  }

  @Roles(Role.STUDENT)
  @Patch('me/achievements/:id')
  @ApiOperation({ summary: 'Edit one of my achievements' })
  @ApiEnvelopeResponse(AchievementResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', 'NOT_FOUND', ...AUTH_ERRORS)
  updateAchievement(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAchievementDto,
  ): Promise<AchievementResponseDto> {
    return this.students.updateAchievement(user.id, id, dto);
  }

  @Roles(Role.STUDENT)
  @Delete('me/achievements/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete one of my achievements' })
  @ApiErrorResponses('NOT_FOUND', ...AUTH_ERRORS)
  deleteAchievement(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.students.deleteAchievement(user.id, id);
  }

  @Roles(Role.COMPANY, Role.ADMIN)
  @Get(':userId/profile')
  @ApiOperation({
    summary: "View a student's profile (BR-07)",
    description:
      'Companies: only if your company is APPROVED and the student chose VERIFIED_COMPANIES visibility ' +
      '(or, from Phase 6, applied to your listing). Admins: always. Otherwise 404 (indistinguishable from a missing student).',
  })
  @ApiEnvelopeResponse(StudentProfileViewDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  viewProfile(
    @CurrentUser() user: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<StudentProfileViewDto> {
    return this.students.viewProfile(user, userId);
  }
}
