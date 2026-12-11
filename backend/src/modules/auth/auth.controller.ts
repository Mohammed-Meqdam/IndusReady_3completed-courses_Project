import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import {
  ApiEnvelopeResponse,
  ApiErrorResponses,
  AuthRateLimit,
  CurrentUser,
  Public,
} from '@common/decorators';
import { AppConfig } from '@config/configuration';
import { UserResponseDto } from '@modules/users/dto/user-response.dto';
import type { AuthUser } from '@shared/interfaces';
import { AuthResult, AuthService } from './auth.service';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterCompanyDto } from './dto/register-company.dto';
import { RegisterStudentDto } from './dto/register-student.dto';

/**
 * HTTP layer only: validation (DTOs), cookies and Swagger. Rules live in AuthService.
 * The refresh token never appears in a response body: only in an httpOnly cookie
 * scoped to /api/v1/auth, so frontend JavaScript (and any XSS) cannot read it.
 */
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly cookie: AppConfig['authCookie'];

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<AppConfig, true>,
  ) {
    this.cookie = config.get('authCookie', { infer: true });
  }

  @Public()
  @AuthRateLimit()
  @Post('register/student')
  @ApiOperation({ summary: 'Register a student account (logs in immediately)' })
  @ApiEnvelopeResponse(AuthResponseDto, { status: HttpStatus.CREATED })
  @ApiErrorResponses('VALIDATION_FAILED', 'EMAIL_ALREADY_REGISTERED', 'RATE_LIMITED')
  async registerStudent(
    @Body() dto: RegisterStudentDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    return this.respond(res, await this.auth.registerStudent(dto));
  }

  @Public()
  @AuthRateLimit()
  @Post('register/company')
  @ApiOperation({
    summary: 'Register a company representative + company (verification starts PENDING)',
  })
  @ApiEnvelopeResponse(AuthResponseDto, { status: HttpStatus.CREATED })
  @ApiErrorResponses('VALIDATION_FAILED', 'EMAIL_ALREADY_REGISTERED', 'RATE_LIMITED')
  async registerCompany(
    @Body() dto: RegisterCompanyDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    return this.respond(res, await this.auth.registerCompany(dto));
  }

  @Public()
  @AuthRateLimit()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in with email and password' })
  @ApiEnvelopeResponse(AuthResponseDto)
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'INVALID_CREDENTIALS',
    'ACCOUNT_SUSPENDED',
    'RATE_LIMITED',
  )
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    return this.respond(res, await this.auth.login(dto));
  }

  @Public()
  @AuthRateLimit()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('refresh_token')
  @ApiOperation({
    summary: 'Get a new access token using the refresh cookie (the cookie is rotated)',
    description:
      'Call with credentials included (fetch `credentials: "include"`). Send only ONE refresh at a ' +
      'time: reusing an already-rotated refresh token logs the session out (theft protection).',
  })
  @ApiEnvelopeResponse(AuthResponseDto)
  @ApiErrorResponses('TOKEN_INVALID', 'ACCOUNT_SUSPENDED', 'RATE_LIMITED')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    try {
      return this.respond(res, await this.auth.refresh(this.readCookie(req)));
    } catch (error) {
      res.clearCookie(this.cookie.name, this.cookieOptions()); // a dead cookie is useless; remove it
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth('refresh_token')
  @ApiOperation({ summary: 'Log out this device (revokes the refresh session, clears the cookie)' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(this.readCookie(req));
    res.clearCookie(this.cookie.name, this.cookieOptions());
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'The logged-in account' })
  @ApiEnvelopeResponse(UserResponseDto)
  @ApiErrorResponses('UNAUTHENTICATED', 'TOKEN_INVALID', 'ACCOUNT_SUSPENDED')
  async me(@CurrentUser() user: AuthUser): Promise<UserResponseDto> {
    return UserResponseDto.from(await this.auth.getProfile(user.id));
  }

  private respond(res: Response, result: AuthResult): AuthResponseDto {
    res.cookie(this.cookie.name, result.refreshToken, {
      ...this.cookieOptions(),
      maxAge: this.refreshMaxAgeMs(),
    });
    return {
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: result.expiresIn,
      user: UserResponseDto.from(result.user),
    };
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.cookie.secure,
      sameSite: this.cookie.sameSite,
      path: this.cookie.path,
    };
  }

  private refreshMaxAgeMs(): number {
    return this.auth.refreshTtlSeconds * 1000;
  }

  private readCookie(req: Request): string | undefined {
    const value = (req.cookies as Record<string, unknown> | undefined)?.[this.cookie.name];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }
}
