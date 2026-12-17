import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../common/decorators/auth.decorators';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { IdPipe } from '../common/dto/id-param.dto';
import { Role } from '../generated/prisma/client';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from './dto/product.dto';
import { ProductsService } from './products.service';

@ApiTags('products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista productos (búsqueda por nombre/SKU, filtros categoría, activo, stock bajo)',
  })
  findAll(@Query() q: ProductQueryDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  findOne(@Param('id', IdPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN)
  create(@Body() dto: CreateProductDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Edita un producto (el stock no se edita aquí)' })
  update(@Param('id', IdPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Elimina el producto, o lo desactiva si tiene historial' })
  remove(@Param('id', IdPipe) id: number) {
    return this.service.remove(id);
  }
}
