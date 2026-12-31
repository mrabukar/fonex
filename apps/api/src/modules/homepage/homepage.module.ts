import { Module } from '@nestjs/common';
import {
  AdminHomepageController,
  HomepageController,
} from './homepage.controller';
import { HomepageService } from './homepage.service';

@Module({
  controllers: [HomepageController, AdminHomepageController],
  providers: [HomepageService],
})
export class HomepageModule {}
