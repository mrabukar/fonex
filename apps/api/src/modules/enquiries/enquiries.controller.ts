import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { EnquiryAnswerDto, EnquiryListDto } from './enquiries.dto';
import { EnquiriesService } from './enquiries.service';

/** Messages from the contact page. There is no delete here. */
@Controller('admin/enquiries')
@Roles(['admin'])
export class EnquiriesController {
  constructor(private readonly enquiries: EnquiriesService) {}

  @Get()
  findPage(@Query() query: EnquiryListDto) {
    return this.enquiries.findPage(query);
  }

  /** For the number in the menu. */
  @Get('waiting')
  countWaiting() {
    return this.enquiries.countWaiting();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.enquiries.findOne(id);
  }

  @Patch(':id')
  setAnswered(
    @Param('id') id: string,
    @Body() body: EnquiryAnswerDto,
    @Session() { user }: UserSession,
  ) {
    return this.enquiries.setAnswered(id, body.answered, user);
  }
}
