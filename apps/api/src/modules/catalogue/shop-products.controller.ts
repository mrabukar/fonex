import { Controller, Get, Param } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { CatalogueService } from './catalogue.service';

/** What shoppers can see. Hidden products must never be returned here. */
@Controller('shop/products')
@AllowAnonymous()
export class ShopProductsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  findAll() {
    return this.catalogue.findVisible();
  }

  @Get(':slug')
  findOne(@Param('slug') slug: string) {
    return this.catalogue.findVisibleBySlug(slug);
  }
}
