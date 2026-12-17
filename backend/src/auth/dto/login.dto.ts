import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@stockpyme.test' })
  @IsEmail({}, { message: 'El correo no es válido' })
  @MaxLength(120)
  email: string;

  @ApiProperty({ example: '********' })
  @IsString({ message: 'La contraseña es obligatoria' })
  @MinLength(1, { message: 'La contraseña es obligatoria' })
  @MaxLength(100)
  password: string;
}
