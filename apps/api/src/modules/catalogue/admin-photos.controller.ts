import { Body, Controller, Post } from '@nestjs/common';
import { Roles } from '@thallesp/nestjs-better-auth';
import { PhotoUploadDto } from './catalogue.dto';
import { PhotosService } from './photos.service';

@Controller('admin/photos')
@Roles(['admin'])
export class AdminPhotosController {
  constructor(private readonly photos: PhotosService) {}

  /** Gives the browser an address to upload one photo to, valid for five minutes. */
  @Post()
  createUpload(@Body() body: PhotoUploadDto) {
    return this.photos.createUpload(body.folder, body.contentType);
  }
}
