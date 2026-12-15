import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ConfirmAccountDto {
  @ApiProperty({ example: 'opaque-confirmation-token' })
  @IsString()
  @IsNotEmpty({ message: 'Token must not be empty' })
  token!: string;
}
