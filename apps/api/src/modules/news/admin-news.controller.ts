import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Roles } from '@thallesp/nestjs-better-auth';
import { ArticleDto, ArticleListDto } from './news.dto';
import { NewsService } from './news.service';

@Controller('admin/news')
@Roles(['admin'])
export class AdminNewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  findPage(@Query() query: ArticleListDto) {
    return this.news.findPage(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.news.findOne(id);
  }

  @Post()
  create(@Body() body: ArticleDto) {
    return this.news.create(body);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: ArticleDto) {
    return this.news.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.news.remove(id);
  }
}
