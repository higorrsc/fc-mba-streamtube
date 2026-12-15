import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ApiErrorEnvelope } from '../common/openapi/api-error-envelope.dto.js';
import authConfig from '../config/auth.config.js';
import { UsersService } from '../users/users.service.js';
import { AUTH_COOKIES } from './auth.constants.js';
import { clearAuthCookies, setAuthCookies } from './auth-cookies.helper.js';
import {
  type AuthenticatedUser,
  CurrentUser,
} from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { AuthUserResponseDto } from './dto/auth-user-response.dto.js';
import { ConfirmAccountDto } from './dto/confirm-account.dto.js';
import { ConfirmPasswordResetDto } from './dto/confirm-password-reset.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto.js';
import { ResendConfirmationDto } from './dto/resend-confirmation.dto.js';
import { AuthPasswordResetService } from './services/auth-password-reset.service.js';
import { AuthRegistrationService } from './services/auth-registration.service.js';
import { AuthSessionService } from './services/auth-session.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authRegistrationService: AuthRegistrationService,
    private readonly authSessionService: AuthSessionService,
    private readonly authPasswordResetService: AuthPasswordResetService,
    @Inject(authConfig.KEY)
    private readonly authCfg: ConfigType<typeof authConfig>,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a new user account and default channel' })
  @ApiCreatedResponse({
    description: 'User account and default channel created',
    type: AuthUserResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation failed (VALIDATION_ERROR)',
    type: ApiErrorEnvelope,
  })
  @ApiConflictResponse({
    description: 'Email already registered (EMAIL_ALREADY_EXISTS)',
    type: ApiErrorEnvelope,
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Content-Type must be application/json',
    type: ApiErrorEnvelope,
  })
  @ApiTooManyRequestsResponse({
    description: 'Rate limit exceeded (5 requests / 60s)',
    type: ApiErrorEnvelope,
  })
  register(@Body() dto: RegisterDto): Promise<AuthUserResponseDto> {
    return this.authRegistrationService.register(dto.email, dto.password);
  }

  @Public()
  @Post('confirmations')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Confirm user account with single-use token' })
  @ApiNoContentResponse({ description: 'Account confirmed' })
  @ApiBadRequestResponse({
    description: 'Validation failed (VALIDATION_ERROR)',
    type: ApiErrorEnvelope,
  })
  @ApiConflictResponse({
    description: 'Invalid, expired, or already used confirmation token',
    type: ApiErrorEnvelope,
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Content-Type must be application/json',
    type: ApiErrorEnvelope,
  })
  @ApiTooManyRequestsResponse({
    description: 'Rate limit exceeded (10 requests / 60s)',
    type: ApiErrorEnvelope,
  })
  confirmAccount(@Body() dto: ConfirmAccountDto): Promise<void> {
    return this.authRegistrationService.confirmAccount(dto.token);
  }

  @Public()
  @Post('confirmations/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({ summary: 'Resend account confirmation email' })
  @ApiNoContentResponse({
    description: 'Confirmation email queued if account exists and is unconfirmed',
  })
  @ApiBadRequestResponse({
    description: 'Validation failed (VALIDATION_ERROR)',
    type: ApiErrorEnvelope,
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Content-Type must be application/json',
    type: ApiErrorEnvelope,
  })
  @ApiTooManyRequestsResponse({
    description: 'Rate limit exceeded (3 requests / 60s)',
    type: ApiErrorEnvelope,
  })
  resendConfirmation(@Body() dto: ResendConfirmationDto): Promise<void> {
    return this.authRegistrationService.resendConfirmation(dto.email);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Authenticate user and set httpOnly auth cookies' })
  @ApiOkResponse({
    description: 'Authenticated user and channel; sets httpOnly cookies',
    type: AuthUserResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation failed (VALIDATION_ERROR)',
    type: ApiErrorEnvelope,
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid credentials (INVALID_CREDENTIALS)',
    type: ApiErrorEnvelope,
  })
  @ApiForbiddenResponse({
    description: 'Account email not confirmed (EMAIL_NOT_CONFIRMED)',
    type: ApiErrorEnvelope,
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Content-Type must be application/json',
    type: ApiErrorEnvelope,
  })
  @ApiTooManyRequestsResponse({
    description: 'Rate limit exceeded (5 requests / 60s)',
    type: ApiErrorEnvelope,
  })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthUserResponseDto> {
    const result = await this.authSessionService.login(dto.email, dto.password);
    setAuthCookies(res, result.accessToken, result.refreshToken, this.authCfg);
    return result.user;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Rotate refresh token and issue new access JWT' })
  @ApiNoContentResponse({
    description: 'Tokens rotated and new httpOnly cookies set',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing, invalid, expired, or reused refresh token',
    type: ApiErrorEnvelope,
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Content-Type must be application/json',
    type: ApiErrorEnvelope,
  })
  @ApiTooManyRequestsResponse({
    description: 'Rate limit exceeded (20 requests / 60s)',
    type: ApiErrorEnvelope,
  })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const rawRefreshToken = req.cookies?.[AUTH_COOKIES.REFRESH_TOKEN] as
      | string
      | undefined;

    try {
      const result = await this.authSessionService.refresh(rawRefreshToken);
      setAuthCookies(
        res,
        result.accessToken,
        result.refreshToken,
        this.authCfg,
      );
    } catch (error) {
      clearAuthCookies(res, this.authCfg);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth('access_token')
  @ApiOperation({ summary: 'Revoke refresh token family and clear cookies' })
  @ApiNoContentResponse({
    description: 'Session revoked and auth cookies cleared',
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Content-Type must be application/json',
    type: ApiErrorEnvelope,
  })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const rawRefreshToken = req.cookies?.[AUTH_COOKIES.REFRESH_TOKEN] as
      | string
      | undefined;
    await this.authSessionService.logout(rawRefreshToken);
    clearAuthCookies(res, this.authCfg);
  }

  @Public()
  @Post('password-resets')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request a password reset email' })
  @ApiNoContentResponse({
    description: 'Password reset email queued if account exists',
  })
  @ApiBadRequestResponse({
    description: 'Validation failed (VALIDATION_ERROR)',
    type: ApiErrorEnvelope,
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Content-Type must be application/json',
    type: ApiErrorEnvelope,
  })
  @ApiTooManyRequestsResponse({
    description: 'Rate limit exceeded (3 requests / 60s)',
    type: ApiErrorEnvelope,
  })
  requestPasswordReset(@Body() dto: RequestPasswordResetDto): Promise<void> {
    return this.authPasswordResetService.requestPasswordReset(dto.email);
  }

  @Public()
  @Post('password-resets/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Confirm password reset and revoke all sessions' })
  @ApiNoContentResponse({
    description: 'Password updated and active sessions revoked',
  })
  @ApiBadRequestResponse({
    description: 'Validation failed or invalid/expired reset token',
    type: ApiErrorEnvelope,
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Content-Type must be application/json',
    type: ApiErrorEnvelope,
  })
  @ApiTooManyRequestsResponse({
    description: 'Rate limit exceeded (5 requests / 60s)',
    type: ApiErrorEnvelope,
  })
  confirmPasswordReset(@Body() dto: ConfirmPasswordResetDto): Promise<void> {
    return this.authPasswordResetService.confirmPasswordReset(
      dto.token,
      dto.password,
    );
  }

  @Get('me')
  @ApiCookieAuth('access_token')
  @ApiOperation({ summary: 'Get the currently authenticated user and channel' })
  @ApiOkResponse({
    description: 'Authenticated user profile and default channel',
    type: AuthUserResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid access_token cookie',
    type: ApiErrorEnvelope,
  })
  async getMe(
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<AuthUserResponseDto> {
    const user = await this.usersService.findByIdWithChannel(
      currentUser.userId,
    );
    if (!user || !user.channel) {
      throw new UnauthorizedException();
    }

    return {
      id: user.id,
      email: user.email,
      channel: {
        id: user.channel.id,
        handle: user.channel.handle,
        name: user.channel.name,
      },
    };
  }
}
