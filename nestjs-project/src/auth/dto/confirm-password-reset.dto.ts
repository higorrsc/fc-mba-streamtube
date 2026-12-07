import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ConfirmPasswordResetDto {
  @ApiProperty({ example: 'opaque-reset-token' })
  @IsString()
  @IsNotEmpty({ message: 'Token must not be empty' })
  token!: string;

  @ApiProperty({ example: 'NewStrongPass123!', minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8, { message: 'Password must be between 8 and 128 characters' })
  @MaxLength(128, { message: 'Password must be between 8 and 128 characters' })
  password!: string;
}
