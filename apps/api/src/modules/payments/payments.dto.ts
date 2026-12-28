import {
  payAccountSchema,
  payActiveSchema,
  paymentListQuerySchema,
  payTestedSchema,
} from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class PayAccountDto extends createZodDto(payAccountSchema) {}
export class PayTestedDto extends createZodDto(payTestedSchema) {}
export class PayActiveDto extends createZodDto(payActiveSchema) {}
export class PaymentListQueryDto extends createZodDto(paymentListQuerySchema) {}
