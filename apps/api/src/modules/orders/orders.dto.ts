import { orderSchema } from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class OrderDto extends createZodDto(orderSchema) {}
