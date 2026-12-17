import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateCategoryDto {
  @ApiProperty({ example: 'Herramientas manuales' })
  @Transform(trim)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(80, { message: 'El nombre admite máximo 80 caracteres' })
  name: string;

  @ApiPropertyOptional({ example: 'Martillos, destornilladores y llaves' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500, { message: 'La descripción admite máximo 500 caracteres' })
  description?: string;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
