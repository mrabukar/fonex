import { createZodDto } from 'nestjs-zod';
import {
  adminProductsQuerySchema,
  catalogueProductSchema,
  productAvailabilitySchema,
  productVisibilitySchema,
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
