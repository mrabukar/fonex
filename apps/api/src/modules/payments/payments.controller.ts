import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  AllowAnonymous,
  Roles,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';
import {
  PayAccountDto,
  PayActiveDto,
  PaymentListQueryDto,
  PayTestedDto,
} from './payments.dto';
import { PaymentsService } from './payments.service';

@Controller('shop/wallets')
@AllowAnonymous()
export class ShopPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  find() {
    return this.payments.findForShoppers();
  }
}

/** Numbers are switched off rather than deleted, so there is no delete here. */
@Controller('admin/payments')
@Roles(['admin'])
export class AdminPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  find() {
    return this.payments.findForAdmin();
  }

  /** Money that came in and went back, for checking against the phones. */
  @Get('received')
  findReceived(@Query() query: PaymentListQueryDto) {
    return this.payments.findReceived(query);
  }

  /** Adds or changes the number of one wallet, for the shop or for one branch. */
  @Put()
  save(@Body() body: PayAccountDto, @Session() { user }: UserSession) {
    return this.payments.save(body, user);
  }

  /** The test payment arrived. This also switches it on. */
  @Post(':id/tested')
  @HttpCode(200)
  tested(
    @Param('id') id: string,
    @Body() body: PayTestedDto,
    @Session() { user }: UserSession,
  ) {
    return this.payments.markTested(id, body.receiver, user);
  }

  @Patch(':id/active')
  setActive(
    @Param('id') id: string,
    @Body() body: PayActiveDto,
    @Session() { user }: UserSession,
  ) {
    return this.payments.setActive(id, body.active, user);
  }
}
