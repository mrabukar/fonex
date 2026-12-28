import {
  orderCancelSchema,
  orderListSchema,
  orderMoveSchema,
  orderMethodSchema,
  orderNoteSchema,
  orderPaidSchema,
  orderSchema,
  payReceivedSchema,
  payRefundSchema,
  trackSchema,
} from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class OrderDto extends createZodDto(orderSchema) {}
export class TrackDto extends createZodDto(trackSchema) {}
export class OrderListDto extends createZodDto(orderListSchema) {}
export class OrderMoveDto extends createZodDto(orderMoveSchema) {}
export class OrderCancelDto extends createZodDto(orderCancelSchema) {}
export class OrderNoteDto extends createZodDto(orderNoteSchema) {}
export class OrderPaidDto extends createZodDto(orderPaidSchema) {}
export class OrderMethodDto extends createZodDto(orderMethodSchema) {}
export class PayReceivedDto extends createZodDto(payReceivedSchema) {}
export class PayRefundDto extends createZodDto(payRefundSchema) {}
