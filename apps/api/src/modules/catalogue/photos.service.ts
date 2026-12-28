import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import type { PhotoFolder } from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { R2Service } from '../../r2/r2.service';

@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly r2: R2Service,
  ) {}

  /** Nothing is saved here. The photo joins a product, category, branch or article once its upload has worked. */
  createUpload(folder: PhotoFolder, contentType: string) {
    return this.r2.createUploadUrl(contentType, folder);
  }

  /** Photos must have been uploaded here, so nobody can link to a file on another site. */
  assertUploaded(folder: PhotoFolder, urls: string[]) {
    if (!urls.every((url) => this.r2.isUploadedTo(folder, url)))
      throw new BadRequestException(
        'One of the photos was not uploaded here. Add it again.',
      );
  }

  /** Deletes files nothing uses any more. Call it after saving, so a failed save never loses a photo. */
  async discard(urls: string[]) {
    if (!urls.length) return;
    try {
      const [images, categories, branches, orderItems, articles] =
        await Promise.all([
          this.prisma.productImage.findMany({ where: { url: { in: urls } } }),
          this.prisma.category.findMany({ where: { imageUrl: { in: urls } } }),
          this.prisma.branch.findMany({ where: { imageUrl: { in: urls } } }),
          this.prisma.orderItem.findMany({ where: { imageUrl: { in: urls } } }),
          this.prisma.newsArticle.findMany({
            where: { imageUrl: { in: urls } },
          }),
        ]);
      const used = new Set([
        ...images.map((image) => image.url),
        ...categories.map((category) => category.imageUrl),
        ...branches.map((branch) => branch.imageUrl),
        ...orderItems.map((item) => item.imageUrl),
        ...articles.map((article) => article.imageUrl),
      ]);
      await Promise.all(
        [...new Set(urls)]
          .filter((url) => !used.has(url))
          .map((url) => this.r2.deleteByPublicUrl(url)),
      );
    } catch (error) {
      // The save itself worked. A file left behind does no harm.
      this.logger.warn(`Could not delete old photos: ${String(error)}`);
    }
  }
}
