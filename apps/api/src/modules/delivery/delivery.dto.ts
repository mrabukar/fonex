import { deliveryChangeSchema, deliveryPlaceSchema } from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class DeliveryPlaceDto extends createZodDto(deliveryPlaceSchema) {}
export class DeliveryChangeDto extends createZodDto(deliveryChangeSchema) {}
