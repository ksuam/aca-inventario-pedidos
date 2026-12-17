import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { OrderStatus } from '../../generated/prisma/client';

export class OrderItemInputDto {
  @ApiProperty({ example: 1 })
  @IsInt({ message: 'productId debe ser un entero' })
  @Min(1)
  productId: number;

  @ApiProperty({ example: 2 })
  @IsInt({ message: 'La cantidad debe ser un entero' })
  @Min(1, { message: 'La cantidad mínima es 1' })
  @Max(10000, { message: 'La cantidad máxima por línea es 10000' })
  quantity: number;
}

/** El cliente envía solo productos y cantidades: el precio y el total los pone el servidor. */
export class CreateOrderDto {
  @ApiProperty({ example: 1 })
  @IsInt({ message: 'Selecciona un cliente' })
  @Min(1, { message: 'Selecciona un cliente' })
  customerId: number;

  @ApiProperty({ type: [OrderItemInputDto] })
  @IsArray({ message: 'items debe ser una lista' })
  @ArrayMinSize(1, { message: 'El pedido debe tener al menos un producto' })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items: OrderItemInputDto[];
}

/** PATCH: se puede cambiar el cliente, los ítems o ambos (los ítems se reemplazan completos). */
export class UpdateOrderDto extends PartialType(CreateOrderDto) {}

export class OrderQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus, { message: 'Estado no válido' })
  status?: OrderStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  customerId?: number;
}
