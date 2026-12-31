import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  toPaginatedResult,
  type AdminEnquiry,
  type AdminEnquiryList,
  type EnquiryListQuery,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';

const enquirySelect = {
  id: true,
  name: true,
  phone: true,
  email: true,
  interest: true,
  message: true,
  createdAt: true,
  answeredAt: true,
  answeredByName: true,
  product: {
    select: {
      id: true,
      name: true,
      priceOnRequest: true,
      // Only products from before the new shop have this one.
      imageUrl: true,
      colours: {
        select: {
          tile: true,
          images: {
            select: { url: true },
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
            take: 1,
          },
        },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        take: 1,
      },
    },
  },
} satisfies Prisma.ContactSubmissionSelect;

type Row = Prisma.ContactSubmissionGetPayload<{ select: typeof enquirySelect }>;

function toEnquiry({ product, ...row }: Row): AdminEnquiry {
  if (!product) return { ...row, product };
  const { colours, imageUrl, ...rest } = product;
  return {
    ...row,
    product: {
      ...rest,
      imageUrl: colours[0]?.images[0]?.url ?? imageUrl,
      tile: colours[0]?.tile ?? null,
    },
  };
}

const OPEN = { answeredAt: null };
const DONE = { answeredAt: { not: null } };

@Injectable()
export class EnquiriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(query: EnquiryListQuery): Promise<AdminEnquiryList> {
    const { show, page, pageSize } = query;
    const matches = this.matches(query);
    const status = { open: OPEN, done: DONE, all: {} }[show];
    const [rows, open, done] = await Promise.all([
      this.prisma.contactSubmission.findMany({
        where: { AND: [matches, status] },
        select: enquirySelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.contactSubmission.count({ where: { AND: [matches, OPEN] } }),
      this.prisma.contactSubmission.count({ where: { AND: [matches, DONE] } }),
    ]);
    const total = { open, done, all: open + done }[show];
    return {
      ...toPaginatedResult(rows.map(toEnquiry), total, page, pageSize),
      counts: { open, done },
    };
  }

  async countWaiting() {
    return {
      count: await this.prisma.contactSubmission.count({ where: OPEN }),
    };
  }

  async findOne(id: string): Promise<AdminEnquiry> {
    const row = await this.prisma.contactSubmission.findUnique({
      where: { id },
      select: enquirySelect,
    });
    if (!row) throw new NotFoundException('We can’t find that message.');
    return toEnquiry(row);
  }

  /** When two people answer at once, the first one stays. */
  async setAnswered(
    id: string,
    answered: boolean,
    who: { id: string; name: string },
  ): Promise<AdminEnquiry> {
    await this.prisma.contactSubmission.updateMany({
      where: { id, ...(answered ? OPEN : DONE) },
      data: answered
        ? {
            answeredAt: new Date(),
            answeredById: who.id,
            answeredByName: who.name,
          }
        : { answeredAt: null, answeredById: null, answeredByName: null },
    });
    return this.findOne(id);
  }

  private matches({ q }: EnquiryListQuery): Prisma.ContactSubmissionWhereInput {
    if (!q) return {};
    const contains = { contains: q, mode: 'insensitive' as const };
    // Saved numbers start with +252, but people type 061…
    const digits = q.replace(/\D/g, '').replace(/^(00252|252|0)/, '');
    const isNumber = digits.length >= 3 && !/[^\d\s()+.-]/.test(q);
    return {
      OR: [
        { name: contains },
        { email: contains },
        { interest: contains },
        { message: contains },
        { product: { name: contains } },
        ...(isNumber ? [{ phone: { contains: digits } }] : []),
      ],
    };
  }
}
