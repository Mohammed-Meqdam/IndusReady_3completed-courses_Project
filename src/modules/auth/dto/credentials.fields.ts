import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

/** Shared field rules so register and login validate email/password identically. */

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);

export const EmailField = () =>
  applyDecorators(
    ApiProperty({ example: 'amina.student@indusready.test', maxLength: 254 }),
    trim,
    IsEmail({}, { message: 'email must be a valid email address' }),
    MaxLength(254),
  );

/**
 * 8-128 characters with at least one letter and one digit. The upper bound stops
 * huge inputs from making argon2 burn CPU (a cheap denial-of-service).
 */
export const NewPasswordField = () =>
  applyDecorators(
    ApiProperty({ example: 'Str0ng-Passw0rd', minLength: 8, maxLength: 128 }),
    IsString(),
    MinLength(8),
    MaxLength(128),
    Matches(/[A-Za-z]/, { message: 'password must contain at least one letter' }),
    Matches(/\d/, { message: 'password must contain at least one digit' }),
  );

export const NameField = (example: string, max = 100) =>
  applyDecorators(
    ApiProperty({ example, minLength: 1, maxLength: max }),
    trim,
    IsString(),
    MinLength(1),
    MaxLength(max),
  );
