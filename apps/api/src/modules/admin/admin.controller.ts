import { Controller, Get, Query } from '@nestjs/common';
import { Roles, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import {
  dashboardFindSchema,
  dashboardQuerySchema,
  reportQuerySchema,
} from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';
import { DashboardService } from './dashboard.service';
import { ReportService } from './report.service';

class DashboardFindDto extends createZodDto(dashboardFindSchema) {}
class DashboardQueryDto extends createZodDto(dashboardQuerySchema) {}
class ReportQueryDto extends createZodDto(reportQuerySchema) {}

@Controller('admin')
@Roles(['admin'])
export class AdminController {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly report: ReportService,
  ) {}

  @Get('ping')
  ping(@Session() session: UserSession) {
    return { ok: true, userId: session.user.id, role: session.user.role };
  }

  @Get('dashboard')
  get(@Query() query: DashboardQueryDto) {
    return this.dashboard.get(query.period);
  }

  @Get('dashboard/find')
  find(@Query() query: DashboardFindDto) {
    return this.dashboard.find(query.q);
  }

  @Get('report')
  getReport(@Query() { from, to }: ReportQueryDto) {
    return this.report.get(from, to);
  }
}
