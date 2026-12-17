import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../common/decorators/auth.decorators';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { Role } from '../generated/prisma/client';
import { CreateStockMovementDto, StockMovementQueryDto } from './dto/stock-movement.dto';
import { StockService } from './stock.service';

@ApiTags('stock-movements')
@ApiBearerAuth()
@Controller('stock-movements')
export class StockMovementsController {
  constructor(private readonly stock: StockService) {}

  @Get()
  @ApiOperation({ summary: 'Historial de movimientos (filtros: productId, type, orderId)' })
  findAll(@Query() q: StockMovementQueryDto) {
    return this.stock.findAll(q);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Registra un movimiento manual; 409 si deja el stock negativo' })
  create(@Body() dto: CreateStockMovementDto, @CurrentUser() user: AuthUser) {
    return this.stock.createManual(dto, user.id);
  }
}
