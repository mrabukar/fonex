import {
  articleListSchema,
  articleSchema,
  newsListQuerySchema,
} from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class ArticleDto extends createZodDto(articleSchema) {}
export class ArticleListDto extends createZodDto(articleListSchema) {}
export class NewsListQueryDto extends createZodDto(newsListQuerySchema) {}
