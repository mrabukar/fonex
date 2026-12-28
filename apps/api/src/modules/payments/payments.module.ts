import { Module } from '@nestjs/common';
import { EmailService } from '../../email/email.service';
import {
  AdminPaymentsController,
  ShopPaymentsController,
} from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  controllers: [ShopPaymentsController, AdminPaymentsController],
  providers: [PaymentsService, EmailService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
