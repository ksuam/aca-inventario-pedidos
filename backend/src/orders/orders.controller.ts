import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { IdPipe } from '../common/dto/id-param.dto';
import { CreateOrderDto, OrderQueryDto, UpdateOrderDto } from './dto/order.dto';
import { OrdersService } from './orders.service';

// ADMIN y VENDEDOR gestionan pedidos.
@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista pedidos (filtros: status, customerId; búsqueda por cliente o número)',
  })
  findAll(@Query() q: OrderQueryDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  findOne(@Param('id', IdPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Crea un pedido PENDIENTE; el servidor fija precios y total' })
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita un pedido PENDIENTE (409 en otro estado)' })
  update(@Param('id', IdPipe) id: number, @Body() dto: UpdateOrderDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Elimina un pedido PENDIENTE (409 en otro estado)' })
  remove(@Param('id', IdPipe) id: number) {
    return this.service.remove(id);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirma y descuenta stock; 409 si falta stock (sin cambios)' })
  confirm(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.service.confirm(id, user.id);
  }

  @Post(':id/deliver')
  @HttpCode(200)
  @ApiOperation({ summary: 'Marca como entregado un pedido CONFIRMADO' })
  deliver(@Param('id', IdPipe) id: number) {
    return this.service.deliver(id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancela; si estaba CONFIRMADO devuelve el stock' })
  cancel(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.service.cancel(id, user.id);
  }
}
