import { Module } from '@nestjs/common';
import { AdminProductsController } from './admin-products.controller';
import { CatalogueService } from './catalogue.service';
import { ShopProductsController } from './shop-products.controller';

@Module({
  controllers: [ShopProductsController, AdminProductsController],
  providers: [CatalogueService],
})
export class CatalogueModule {}
