import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '@thallesp/nestjs-better-auth';
import {
  CategoryItemDto,
  ShopListItemDto,
  ShopListOrderDto,
  ShopListRemoveDto,
} from './catalogue.dto';
import { ShopListsService } from './shop-lists.service';

@Controller('admin/categories')
@Roles(['admin'])
export class AdminCategoriesController {
  constructor(private readonly lists: ShopListsService) {}

  @Get()
  findAll() {
    return this.lists.findAll('category');
  }

  @Post()
  create(@Body() body: CategoryItemDto) {
    return this.lists.create('category', body);
  }

  // Must stay above ":id", which would match "order" too.
  @Patch('order')
  reorder(@Body() body: ShopListOrderDto) {
    return this.lists.reorder('category', body.ids);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: CategoryItemDto) {
    return this.lists.update('category', id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Query() query: ShopListRemoveDto) {
    return this.lists.remove('category', id, query.moveTo);
  }
}

@Controller('admin/brands')
@Roles(['admin'])
export class AdminBrandsController {
  constructor(private readonly lists: ShopListsService) {}

  @Get()
  findAll() {
    return this.lists.findAll('brand');
  }

  @Post()
  create(@Body() body: ShopListItemDto) {
    return this.lists.create('brand', body);
  }

  // Must stay above ":id", which would match "order" too.
  @Patch('order')
  reorder(@Body() body: ShopListOrderDto) {
    return this.lists.reorder('brand', body.ids);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: ShopListItemDto) {
    return this.lists.update('brand', id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Query() query: ShopListRemoveDto) {
    return this.lists.remove('brand', id, query.moveTo);
  }
}
