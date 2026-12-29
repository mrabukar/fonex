import { Module } from '@nestjs/common';
import { EmailService } from '../../email/email.service';
import {
  AdminPaymentsController,
  ShopPaymentsController,
} from './payments.controller';
import { PaymentsService } from './payments.service';
import { StripeService } from './stripe.service';

@Module({
  controllers: [ShopPaymentsController, AdminPaymentsController],
  providers: [PaymentsService, StripeService, EmailService],
  exports: [PaymentsService, StripeService],
})
export class PaymentsModule {}
