import { Controller, Get, UnauthorizedException } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiErrorEnvelope } from '../common/openapi/api-error-envelope.dto.js';
import { UsersService } from '../users/users.service.js';
import {
  type AuthenticatedUser,
  CurrentUser,
} from './decorators/current-user.decorator.js';
import { AuthUserResponseDto } from './dto/auth-user-response.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly usersService: UsersService) {}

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
