import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
// Un campo opcional enviado vacío significa "sin dato": se guarda null (así un PATCH puede borrarlo).
const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? null : trim({ value });

export class CreateCustomerDto {
  @ApiProperty({ example: 'Construcciones Andinas S.A.S.' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(120, { message: 'El nombre admite máximo 120 caracteres' })
  name: string;

  @ApiProperty({ example: '900123456', description: 'Cédula o NIT (único)' })
  @Transform(trim)
  @IsString()
  @Matches(/^[0-9A-Za-z-]{5,30}$/, {
    message: 'El documento debe tener entre 5 y 30 caracteres (números, letras o guion)',
  })
  document: string;

  @ApiPropertyOptional({ example: '3001234567' })
  @IsOptional()
  @Transform(emptyToNull)
  @Matches(/^[0-9+ -]{7,20}$/, { message: 'El teléfono no es válido' })
  phone?: string | null;

  @ApiPropertyOptional({ example: 'compras@andinas.test' })
  @IsOptional()
  @Transform(emptyToNull)
  @IsEmail({}, { message: 'El correo no es válido' })
  @MaxLength(120)
  email?: string | null;
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {}
