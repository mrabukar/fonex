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
import {
  OrderCancelDto,
  OrderListDto,
  OrderMoveDto,
  OrderNoteDto,
} from './orders.dto';

/** Orders are cancelled rather than deleted, so there is no delete here. */
@Controller('admin/orders')
@Roles(['admin'])
export class AdminOrdersController {
  constructor(private readonly orders: AdminOrdersService) {}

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
}
