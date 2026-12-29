import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { DashboardService } from './dashboard.service';

@Module({
  controllers: [AdminController],
  providers: [DashboardService],
})
export class AdminModule {}
