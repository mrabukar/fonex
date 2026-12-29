import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { minutes, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { StripeService } from '../payments/stripe.service';
import { CardPaymentsService } from './card-payments.service';
import { OrderPaymentsService } from './order-payments.service';
import { OrderDto, OrderPaidDto, OrderMethodDto, TrackDto } from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@AllowAnonymous()
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly payments: OrderPaymentsService,
    private readonly cards: CardPaymentsService,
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

  /** Opens Stripe's page for this order, or says it is paid already. */
  @Post('card')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: minutes(10) } })
  startCard(@Body() body: TrackDto) {
    return this.cards.start(body);
  }

  /** Back from Stripe. Stripe is asked whether it was paid. */
  @Post('card/check')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: minutes(10) } })
  checkCard(@Body() body: TrackDto) {
    return this.cards.check(body);
  }
}

/** Stripe tells us here when a card payment went through, even if the customer closed the page. */
@Controller('stripe')
@AllowAnonymous()
export class StripeEventsController {
  constructor(
    private readonly stripe: StripeService,
    private readonly cards: CardPaymentsService,
  ) {}

  @Post('events')
  @HttpCode(200)
  async event(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    const event = this.stripe.readEvent(req.rawBody, signature);
    if (!event) throw new BadRequestException('This is not from Stripe.');
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    )
      await this.cards.fromStripe(event.data.object);
    return { received: true };
  }
}
