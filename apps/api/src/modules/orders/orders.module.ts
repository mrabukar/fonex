import { Module } from '@nestjs/common';
import { minutes, ThrottlerModule } from '@nestjs/throttler';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [
    // Per visitor address. Every try counts, also one that is refused.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: minutes(10), limit: 5 }],
      errorMessage:
        'Too many orders from your connection. Wait 10 minutes, or call us.',
    }),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
