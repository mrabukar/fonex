import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { DashboardService } from './dashboard.service';
import { ReportService } from './report.service';

@Module({
  controllers: [AdminController],
  providers: [DashboardService, ReportService],
})
export class AdminModule {}
