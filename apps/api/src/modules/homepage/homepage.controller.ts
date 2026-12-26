import { Body, Controller, Get, Put } from '@nestjs/common';
import { AllowAnonymous, Roles } from '@thallesp/nestjs-better-auth';
import { HomepageDto } from './homepage.dto';
import { HomepageService } from './homepage.service';

@Controller('homepage')
@AllowAnonymous()
export class HomepageController {
  constructor(private readonly homepage: HomepageService) {}

  @Get()
  find() {
    return this.homepage.findForShoppers();
  }
}

@Controller('admin/homepage')
@Roles(['admin'])
export class AdminHomepageController {
  constructor(private readonly homepage: HomepageService) {}

  @Get()
  find() {
    return this.homepage.findForAdmin();
  }

  /** Replaces every choice on the homepage. */
  @Put()
  save(@Body() body: HomepageDto) {
    return this.homepage.save(body);
  }
}
