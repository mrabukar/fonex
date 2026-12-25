import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Roles } from '@thallesp/nestjs-better-auth';
import {
  AdminProductsQueryDto,
  CatalogueProductDto,
  ProductAvailabilityDto,
  ProductCategoryDto,
  ProductPriceDto,
  ProductVisibilityDto,
} from './catalogue.dto';
import { CatalogueService } from './catalogue.service';

@Controller('admin/products')
@Roles(['admin'])
export class AdminProductsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  findAll(@Query() query: AdminProductsQueryDto) {
    return this.catalogue.findAllForAdmin(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.catalogue.findOneForAdmin(id);
  }

  @Post()
  create(@Body() body: CatalogueProductDto) {
    return this.catalogue.create(body);
  }

  /** Replaces the whole product, including its colours and sizes. */
  @Put(':id')
  update(@Param('id') id: string, @Body() body: CatalogueProductDto) {
    return this.catalogue.update(id, body);
  }

  @Patch(':id/visibility')
  setVisibility(@Param('id') id: string, @Body() body: ProductVisibilityDto) {
    return this.catalogue.setVisibility(id, body.visible);
  }

  @Patch(':id/availability')
  setAvailability(
    @Param('id') id: string,
    @Body() body: ProductAvailabilityDto,
  ) {
    return this.catalogue.setAvailability(id, body);
  }

  @Patch(':id/category')
  setCategory(@Param('id') id: string, @Body() body: ProductCategoryDto) {
    return this.catalogue.setCategory(id, body.categoryId);
  }

  @Patch(':id/price')
  setPrice(@Param('id') id: string, @Body() body: ProductPriceDto) {
    return this.catalogue.setPrice(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.catalogue.remove(id);
  }
}
