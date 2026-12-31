import { Module } from '@nestjs/common';
import {
  AdminDeliveryController,
  DeliveryController,
} from './delivery.controller';
import { DeliveryService } from './delivery.service';

@Module({
  controllers: [DeliveryController, AdminDeliveryController],
  providers: [DeliveryService],
})
export class DeliveryModule {}
