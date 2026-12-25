import { Module } from '@nestjs/common';
import { AdminProductsController } from './admin-products.controller';
import {
  AdminBrandsController,
  AdminCategoriesController,
} from './admin-lists.controller';
import { CatalogueService } from './catalogue.service';
import { ShopListsService } from './shop-lists.service';
import { ShopProductsController } from './shop-products.controller';

@Module({
  controllers: [
    ShopProductsController,
    AdminProductsController,
    AdminCategoriesController,
    AdminBrandsController,
  ],
  providers: [CatalogueService, ShopListsService],
})
export class CatalogueModule {}
