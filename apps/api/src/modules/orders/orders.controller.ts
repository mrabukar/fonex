import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { minutes, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { OrderDto, TrackDto } from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@AllowAnonymous()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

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
}
