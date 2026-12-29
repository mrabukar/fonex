import { Module } from '@nestjs/common';
import { EmailService } from '../../email/email.service';
import { PaymentsModule } from '../payments/payments.module';
import { AdminOrdersController } from './admin-orders.controller';
import { AdminOrdersService } from './admin-orders.service';
import { CardPaymentsService } from './card-payments.service';
import { OrderPaymentsService } from './order-payments.service';
import { OrdersController, StripeEventsController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [PaymentsModule],
  controllers: [
    OrdersController,
    AdminOrdersController,
    StripeEventsController,
  ],
  providers: [
    OrdersService,
    AdminOrdersService,
    OrderPaymentsService,
    CardPaymentsService,
    EmailService,
  ],
})
export class OrdersModule {}
