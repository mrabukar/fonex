import { homepageSchema } from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class HomepageDto extends createZodDto(homepageSchema) {}
