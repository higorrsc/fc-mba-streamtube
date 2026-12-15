import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'user@example.com', maxLength: 255 })
  @IsEmail({}, { message: 'Must be a valid email address' })
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'StrongPass123!', maxLength: 128 })
  @IsString()
  @IsNotEmpty({ message: 'Password must not be empty' })
  @MaxLength(128)
  password!: string;
}
