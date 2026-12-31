import { Controller, Get } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { BranchesService } from './branches.service';

/** What shoppers can see. Branches that are off must never be returned here. */
@Controller('shop/branches')
@AllowAnonymous()
export class ShopBranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Get()
  findAll() {
    return this.branches.findActive();
  }
}
