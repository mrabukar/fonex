import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { AdminOrdersService } from './admin-orders.service';
import { CardPaymentsService } from './card-payments.service';
import { OrderPaymentsService } from './order-payments.service';
import {
  OrderCancelDto,
  OrderListDto,
  OrderMoveDto,
  OrderNoteDto,
  PayReceivedDto,
  PayRefundDto,
} from './orders.dto';

/** Orders are cancelled rather than deleted, so there is no delete here. */
@Controller('admin/orders')
@Roles(['admin'])
export class AdminOrdersController {
  constructor(
    private readonly orders: AdminOrdersService,
    private readonly payments: OrderPaymentsService,
    private readonly cards: CardPaymentsService,
  ) {}

  @Get()
  findPage(@Query() query: OrderListDto) {
    return this.orders.findPage(query);
  }

  /** How many wait for a call, for the number in the menu. */
  @Get('waiting')
  countWaiting() {
    return this.orders.countWaiting();
  }

  @Get(':number')
  findOne(@Param('number') number: string) {
    return this.orders.findOne(number);
  }

  /** One step forward or back. */
  @Post(':number/move')
  @HttpCode(200)
  move(
    @Param('number') number: string,
    @Body() body: OrderMoveDto,
    @Session() { user }: UserSession,
  ) {
    return this.orders.move(number, body, user);
  }

  @Post(':number/no-answer')
  @HttpCode(200)
  noAnswer(@Param('number') number: string, @Session() { user }: UserSession) {
    return this.orders.noAnswer(number, user);
  }

  @Post(':number/cancel')
  @HttpCode(200)
  cancel(
    @Param('number') number: string,
    @Body() body: OrderCancelDto,
    @Session() { user }: UserSession,
  ) {
    return this.orders.cancel(number, body, user);
  }

  @Patch(':number/note')
  setNote(@Param('number') number: string, @Body() body: OrderNoteDto) {
    return this.orders.setNote(number, body.note);
  }

  /** The money is in the shop's account. */
  @Post(':number/payment/received')
  @HttpCode(200)
  received(
    @Param('number') number: string,
    @Body() body: PayReceivedDto,
    @Session() { user }: UserSession,
  ) {
    return this.payments.received(number, body, user);
  }

  @Post(':number/payment/not-found')
  @HttpCode(200)
  notFound(@Param('number') number: string, @Session() { user }: UserSession) {
    return this.payments.notFound(number, user);
  }

  @Post(':number/payment/undo')
  @HttpCode(200)
  undo(@Param('number') number: string, @Session() { user }: UserSession) {
    return this.payments.undo(number, user);
  }

  @Post(':number/payment/on-delivery')
  @HttpCode(200)
  payOnDelivery(
    @Param('number') number: string,
    @Session() { user }: UserSession,
  ) {
    return this.payments.payOnDelivery(number, user);
  }

  @Post(':number/payment/refunded')
  @HttpCode(200)
  refunded(
    @Param('number') number: string,
    @Body() body: PayRefundDto,
    @Session() { user }: UserSession,
  ) {
    return this.payments.refunded(number, body.reference, user);
  }

  /** Asks Stripe again, for a card payment that seems missing. */
  @Post(':number/payment/card-check')
  @HttpCode(200)
  checkCard(@Param('number') number: string) {
    return this.cards.checkForTeam(number);
  }
}
