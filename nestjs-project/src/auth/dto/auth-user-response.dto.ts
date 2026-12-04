import { ApiProperty } from '@nestjs/swagger';

export class AuthChannelResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'joao.silva' })
  handle!: string;

  @ApiProperty({ example: 'joao.silva' })
  name!: string;
}

export class AuthUserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'joao.silva@gmail.com' })
  email!: string;

  @ApiProperty({ type: AuthChannelResponseDto })
  channel!: AuthChannelResponseDto;
}
