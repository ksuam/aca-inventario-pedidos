import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

// El precio viaja como texto ("12500.50") para no perder precisión con decimales binarios.
const PRICE_REGEX = /^\d{1,10}(\.\d{1,2})?$/;

export class CreateProductDto {
  @ApiProperty({ example: 'HER-001', description: 'Código único (mayúsculas, números y guion)' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z0-9-]{3,40}$/, {
    message: 'El SKU debe tener de 3 a 40 caracteres: letras, números o guion',
  })
  sku: string;

  @ApiProperty({ example: 'Martillo de uña 16 oz' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(120, { message: 'El nombre admite máximo 120 caracteres' })
  name: string;

  @ApiProperty({ example: '25900.00', description: 'Precio en pesos, máximo 2 decimales' })
  @Transform(({ value }) => (typeof value === 'number' ? String(value) : value))
  @IsString({ message: 'El precio es obligatorio' })
  @Matches(PRICE_REGEX, { message: 'El precio debe ser un número positivo con máximo 2 decimales' })
  price: string;

  @ApiProperty({ example: 5, description: 'Stock mínimo antes de reponer' })
  @IsInt({ message: 'El stock mínimo debe ser un entero' })
  @Min(0, { message: 'El stock mínimo no puede ser negativo' })
  minStock: number;

  @ApiProperty({ example: 1 })
  @IsInt({ message: 'Selecciona una categoría' })
  @Min(1, { message: 'Selecciona una categoría' })
  categoryId: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({
    example: 20,
    description: 'Stock inicial: se registra como un movimiento ENTRADA, no editando el producto',
  })
  @IsOptional()
  @IsInt({ message: 'El stock inicial debe ser un entero' })
  @Min(0, { message: 'El stock inicial no puede ser negativo' })
  initialStock?: number;
}

// Al editar no se acepta stock ni stock inicial: el stock solo cambia por movimientos o pedidos.
// Como la API rechaza propiedades desconocidas, enviar "stock" responde 400.
export class UpdateProductDto extends PartialType(
  OmitType(CreateProductDto, ['initialStock'] as const),
) {}

export class ProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoryId?: number;

  @ApiPropertyOptional({ enum: ['true', 'false', 'all'], default: 'all' })
  @IsOptional()
  @IsIn(['true', 'false', 'all'])
  active?: 'true' | 'false' | 'all';

  @ApiPropertyOptional({ description: 'Solo productos con stock <= stock mínimo' })
  @IsOptional()
  @IsIn(['true', 'false'])
  lowStock?: 'true' | 'false';
}
