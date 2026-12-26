import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { Roles } from '@thallesp/nestjs-better-auth';
import { BranchActiveDto, BranchDto, BranchProductsDto } from './branch.dto';
import { BranchesService } from './branches.service';

/** Branches are switched off rather than deleted, so there is no delete here. */
@Controller('admin/branches')
@Roles(['admin'])
export class AdminBranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Get()
  findAll() {
    return this.branches.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.branches.findOne(id);
  }

  @Post()
  create(@Body() body: BranchDto) {
    return this.branches.create(body);
  }

  /** Replaces all the details. */
  @Put(':id')
  update(@Param('id') id: string, @Body() body: BranchDto) {
    return this.branches.update(id, body);
  }

  @Patch(':id/active')
  setActive(@Param('id') id: string, @Body() body: BranchActiveDto) {
    return this.branches.setActive(id, body.active);
  }

  /** The ids of the products this branch has. */
  @Get(':id/products')
  findProducts(@Param('id') id: string) {
    return this.branches.findProducts(id);
  }

  @Patch(':id/products')
  changeProducts(@Param('id') id: string, @Body() body: BranchProductsDto) {
    return this.branches.changeProducts(id, body);
  }
}
