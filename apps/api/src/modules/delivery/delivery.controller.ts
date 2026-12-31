import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { AllowAnonymous, Roles } from '@thallesp/nestjs-better-auth';
import {
  DeliveryChangeDto,
  DeliveryPlaceDto,
  DeliveryPricesDto,
} from './delivery.dto';
import { DeliveryService } from './delivery.service';

/** Only the places Fonex delivers to. */
@Controller('delivery')
@AllowAnonymous()
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get()
  findActive() {
    return this.delivery.findActive();
  }
}

/** Places are switched off rather than deleted. Every change returns the whole region. */
@Controller('admin/delivery')
@Roles(['admin'])
export class AdminDeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get()
  findAll() {
    return this.delivery.findAll();
  }

  /** Returns every region, because the prices can be in any of them. */
  @Patch('prices')
  setPrices(@Body() body: DeliveryPricesDto) {
    return this.delivery.setPrices(body.prices);
  }

  @Post('regions')
  addRegion(@Body() body: DeliveryPlaceDto) {
    return this.delivery.addRegion(body.name);
  }

  @Patch('regions/:id')
  changeRegion(@Param('id') id: string, @Body() body: DeliveryChangeDto) {
    return this.delivery.changeRegion(id, body);
  }

  @Post('regions/:id/districts')
  addDistrict(@Param('id') id: string, @Body() body: DeliveryPlaceDto) {
    return this.delivery.addDistrict(id, body.name);
  }

  @Patch('districts/:id')
  changeDistrict(@Param('id') id: string, @Body() body: DeliveryChangeDto) {
    return this.delivery.changeDistrict(id, body);
  }
}
