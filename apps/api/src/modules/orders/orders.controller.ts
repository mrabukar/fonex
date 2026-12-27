import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { OrderDto } from './orders.dto';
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
}
