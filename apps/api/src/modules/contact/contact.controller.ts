import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { ContactService } from './contact.service';
import { ContactDto } from './contact.dto';

@Controller('contact')
@AllowAnonymous()
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Post()
  @UseGuards(ThrottlerGuard)
  submit(@Body() body: ContactDto) {
    return this.contactService.submit(body);
  }
}
