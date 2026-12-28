import {
  orderCancelSchema,
  orderListSchema,
  orderMoveSchema,
  orderNoteSchema,
  orderSchema,
  trackSchema,
} from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class OrderDto extends createZodDto(orderSchema) {}
export class TrackDto extends createZodDto(trackSchema) {}
export class OrderListDto extends createZodDto(orderListSchema) {}
export class OrderMoveDto extends createZodDto(orderMoveSchema) {}
export class OrderCancelDto extends createZodDto(orderCancelSchema) {}
export class OrderNoteDto extends createZodDto(orderNoteSchema) {}
