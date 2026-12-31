import { enquiryAnswerSchema, enquiryListSchema } from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class EnquiryListDto extends createZodDto(enquiryListSchema) {}
export class EnquiryAnswerDto extends createZodDto(enquiryAnswerSchema) {}
