import { Module } from '@nestjs/common';
import { StockMovementsModule } from '../stock-movements/stock-movements.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [StockMovementsModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
