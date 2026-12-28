import { Injectable, Logger } from '@nestjs/common';
import type { ContactInput } from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { type ContactNotification } from '../../email/templates/contact-notification';
import { EmailService } from '../../email/email.service';

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async submit({ productId, ...input }: ContactInput) {
    // The message matters more than the product, which may just have been removed.
    const product = productId
      ? await this.prisma.product.findUnique({
          where: { id: productId },
          select: { id: true, name: true },
        })
      : null;
    const { id, createdAt } = await this.prisma.contactSubmission.create({
      data: { ...input, productId: product?.id },
      select: { id: true, createdAt: true },
    });
    // Not awaited, so a slow mail server never keeps the customer waiting.
    void this.tellTeam({
      ...input,
      id,
      createdAt,
      productName: product?.name ?? null,
    });
    return { received: true, id };
  }

  /** The message is already saved, so an email that fails is only logged. */
  private async tellTeam(message: ContactNotification) {
    try {
      await this.email.sendContactNotification(message);
    } catch (error) {
      this.logger.warn(
        `The team email for message ${message.id} was not sent: ${error}`,
      );
    }
  }
}
