import { Controller, Get, Param, Query } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { NewsListQueryDto } from './news.dto';
import { NewsService } from './news.service';

/** For visitors. Only published articles. */
@Controller('news')
@AllowAnonymous()
export class NewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  findPublished(@Query() query: NewsListQueryDto) {
    return this.news.findPublished(query);
  }

  @Get(':slug')
  findOne(@Param('slug') slug: string) {
    return this.news.findPublishedBySlug(slug);
  }
}
