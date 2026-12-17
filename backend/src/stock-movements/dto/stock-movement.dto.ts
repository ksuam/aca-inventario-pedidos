import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  NotEquals,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { MovementType } from '../../generated/prisma/client';

export class CreateStockMovementDto {
  @ApiProperty({ example: 1 })
  @IsInt({ message: 'productId debe ser un entero' })
  @Min(1)
  productId: number;

  @ApiProperty({ enum: MovementType, example: MovementType.ENTRADA })
  @IsEnum(MovementType, { message: 'type debe ser ENTRADA, SALIDA o AJUSTE' })
  type: MovementType;

  @ApiProperty({ example: 10, description: 'Positiva en ENTRADA/SALIDA; con signo en AJUSTE' })
  @IsInt({ message: 'La cantidad debe ser un entero' })
  @NotEquals(0, { message: 'La cantidad no puede ser cero' })
  quantity: number;

  @ApiProperty({ example: 'Compra a proveedor' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'El motivo es obligatorio' })
  @MaxLength(200)
  reason: string;
}

export class StockMovementQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  productId?: number;

  @ApiPropertyOptional({ enum: MovementType })
  @IsOptional()
  @IsEnum(MovementType)
  type?: MovementType;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  orderId?: number;
}
