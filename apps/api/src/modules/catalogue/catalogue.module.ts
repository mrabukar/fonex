import { Module } from '@nestjs/common';
import { R2Service } from '../../r2/r2.service';
import { AdminPhotosController } from './admin-photos.controller';
import { AdminProductsController } from './admin-products.controller';
import {
  AdminBrandsController,
  AdminCategoriesController,
} from './admin-lists.controller';
import { CatalogueService } from './catalogue.service';
import { PhotosService } from './photos.service';
import { ShopListsService } from './shop-lists.service';
import { ShopProductsController } from './shop-products.controller';

@Module({
  controllers: [
    ShopProductsController,
    AdminProductsController,
    AdminCategoriesController,
    AdminBrandsController,
    AdminPhotosController,
  ],
  providers: [CatalogueService, ShopListsService, PhotosService, R2Service],
  exports: [PhotosService],
})
export class CatalogueModule {}
