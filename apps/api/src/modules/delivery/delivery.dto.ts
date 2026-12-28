import {
  deliveryChangeSchema,
  deliveryPlaceSchema,
  deliveryPricesSchema,
} from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class DeliveryPlaceDto extends createZodDto(deliveryPlaceSchema) {}
export class DeliveryPricesDto extends createZodDto(deliveryPricesSchema) {}
export class DeliveryChangeDto extends createZodDto(deliveryChangeSchema) {}
