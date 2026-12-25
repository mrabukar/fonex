import { createZodDto } from 'nestjs-zod';
import {
  adminProductsQuerySchema,
  catalogueProductSchema,
  productAvailabilitySchema,
  productCategorySchema,
  productPriceSchema,
  productVisibilitySchema,
  shopListItemSchema,
  shopListOrderSchema,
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
export class ShopListItemDto extends createZodDto(shopListItemSchema) {}
export class ShopListOrderDto extends createZodDto(shopListOrderSchema) {}
