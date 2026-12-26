import { createZodDto } from 'nestjs-zod';
import {
  adminProductsQuerySchema,
  catalogueProductSchema,
  categoryPhotoSchema,
  photoUploadSchema,
  productAvailabilitySchema,
  productCategorySchema,
  productPriceSchema,
  productVisibilitySchema,
  shopListItemSchema,
  shopListOrderSchema,
  shopListRemoveSchema,
} from '@fonex/shared';

export class CatalogueProductDto extends createZodDto(catalogueProductSchema) {}
export class AdminProductsQueryDto extends createZodDto(
  adminProductsQuerySchema,
) {}
export class ProductVisibilityDto extends createZodDto(
  productVisibilitySchema,
) {}
export class ProductAvailabilityDto extends createZodDto(
  productAvailabilitySchema,
) {}
export class ProductCategoryDto extends createZodDto(productCategorySchema) {}
export class ProductPriceDto extends createZodDto(productPriceSchema) {}
export class PhotoUploadDto extends createZodDto(photoUploadSchema) {}
export class CategoryPhotoDto extends createZodDto(categoryPhotoSchema) {}
export class ShopListItemDto extends createZodDto(shopListItemSchema) {}
export class ShopListOrderDto extends createZodDto(shopListOrderSchema) {}
export class ShopListRemoveDto extends createZodDto(shopListRemoveSchema) {}
