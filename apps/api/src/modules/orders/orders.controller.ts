import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { minutes, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { OrderPaymentsService } from './order-payments.service';
import { OrderDto, OrderPaidDto, OrderMethodDto, TrackDto } from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@AllowAnonymous()
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly payments: OrderPaymentsService,
  ) {}

  @Post()
  @UseGuards(ThrottlerGuard)
  place(@Body() body: OrderDto) {
    return this.orders.place(body);
  }

  /** An open page asks once a minute, and many phones here share one address. */
  @Post('track')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: minutes(10) } })
  track(@Body() body: TrackDto) {
    return this.orders.track(body);
  }

  /** The customer sent the money. */
  @Post('paid')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: minutes(10) } })
  paid(@Body() body: OrderPaidDto) {
    return this.payments.sent(body);
  }

  @Post('payment-method')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: minutes(10) } })
  changeMethod(@Body() body: OrderMethodDto) {
    return this.payments.changeMethod(body);
  }
}
