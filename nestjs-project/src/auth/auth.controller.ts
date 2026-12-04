import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ApiErrorEnvelope } from '../common/openapi/api-error-envelope.dto.js';
import { UsersService } from '../users/users.service.js';
import {
  type AuthenticatedUser,
  CurrentUser,
} from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { AuthUserResponseDto } from './dto/auth-user-response.dto.js';
import { ConfirmAccountDto } from './dto/confirm-account.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendConfirmationDto } from './dto/resend-confirmation.dto.js';
import { AuthRegistrationService } from './services/auth-registration.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authRegistrationService: AuthRegistrationService,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a new user account and default channel' })
  @ApiCreatedResponse({ type: AuthUserResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorEnvelope })
  @ApiConflictResponse({ type: ApiErrorEnvelope })
  @ApiUnsupportedMediaTypeResponse({ type: ApiErrorEnvelope })
  @ApiTooManyRequestsResponse({ type: ApiErrorEnvelope })
  register(@Body() dto: RegisterDto): Promise<AuthUserResponseDto> {
    return this.authRegistrationService.register(dto.email, dto.password);
  }

  @Public()
  @Post('confirmations')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Confirm user account with single-use token' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiErrorEnvelope })
  @ApiConflictResponse({ type: ApiErrorEnvelope })
  @ApiUnsupportedMediaTypeResponse({ type: ApiErrorEnvelope })
  @ApiTooManyRequestsResponse({ type: ApiErrorEnvelope })
  confirmAccount(@Body() dto: ConfirmAccountDto): Promise<void> {
    return this.authRegistrationService.confirmAccount(dto.token);
  }

  @Public()
  @Post('confirmations/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({ summary: 'Resend account confirmation email' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiErrorEnvelope })
  @ApiUnsupportedMediaTypeResponse({ type: ApiErrorEnvelope })
  @ApiTooManyRequestsResponse({ type: ApiErrorEnvelope })
  resendConfirmation(@Body() dto: ResendConfirmationDto): Promise<void> {
    return this.authRegistrationService.resendConfirmation(dto.email);
  }

  @Get('me')
  @ApiCookieAuth('access_token')
  @ApiOperation({ summary: 'Get the currently authenticated user and channel' })
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorEnvelope })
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
