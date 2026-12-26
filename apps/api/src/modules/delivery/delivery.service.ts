import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AdminDeliveryRegion,
  DeliveryChange,
  DeliveryRegion,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';

type Tx = Prisma.TransactionClient;

// The development database is far away, so a few round trips can take seconds.
const SAVE_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

const regionSelect = {
  id: true,
  name: true,
  feeCents: true,
  districts: {
    select: { id: true, name: true, feeCents: true, active: true },
    orderBy: { name: 'asc' },
  },
} satisfies Prisma.DeliveryRegionSelect;

@Injectable()
export class DeliveryService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<AdminDeliveryRegion[]> {
    return this.prisma.deliveryRegion.findMany({
      select: regionSelect,
      orderBy: { name: 'asc' },
    });
  }

  async findActive(): Promise<DeliveryRegion[]> {
    const regions = await this.findAll();
    return regions
      .map(({ id, name, feeCents: regionFee, districts }) => ({
        id,
        name,
        districts: districts.flatMap((d) => {
          const feeCents = d.feeCents ?? regionFee;
          return d.active && feeCents !== null
            ? [{ id: d.id, name: d.name, feeCents }]
            : [];
        }),
      }))
      .filter((region) => region.districts.length > 0);
  }

  addRegion(name: string) {
    return this.save(
      async (tx) => (await tx.deliveryRegion.create({ data: { name } })).id,
    );
  }

  addDistrict(regionId: string, name: string) {
    return this.save(async (tx) => {
      await this.load(tx, regionId);
      await tx.deliveryDistrict.create({ data: { regionId, name } });
      return regionId;
    });
  }

  changeRegion(id: string, { active, ...fields }: DeliveryChange) {
    return this.save(async (tx) => {
      const region = await this.load(tx, id);
      const next = {
        ...region,
        ...defined(fields),
        districts: region.districts.map((d) => ({
          ...d,
          active: active ?? d.active,
        })),
      };
      this.assertFees(next, active === true);
      await tx.deliveryRegion.update({ where: { id }, data: fields });
      if (active !== undefined)
        await tx.deliveryDistrict.updateMany({
          where: { regionId: id },
          data: { active },
        });
      return id;
    });
  }

  changeDistrict(id: string, change: DeliveryChange) {
    return this.save(async (tx) => {
      const found = await tx.deliveryDistrict.findUnique({ where: { id } });
      if (!found) throw this.missing();
      const region = await this.load(tx, found.regionId);
      const next = {
        ...region,
        districts: region.districts.map((d) =>
          d.id === id ? { ...d, ...defined(change) } : d,
        ),
      };
      this.assertFees(next, change.active === true);
      await tx.deliveryDistrict.update({ where: { id }, data: change });
      return region.id;
    });
  }

  /** A district that is on must have a fee, its own or its region's. */
  private assertFees(
    { feeCents, districts }: AdminDeliveryRegion,
    switchingOn: boolean,
  ) {
    if (feeCents !== null) return;
    const missing = districts.filter((d) => d.active && d.feeCents === null);
    if (!missing.length) return;
    const names =
      missing.length === 1
        ? missing[0].name
        : `${missing[0].name} and ${missing.length - 1} more`;
    throw new ConflictException(
      switchingOn
        ? `Set a fee first. ${names} would have none.`
        : `${names} would be left without a fee. Switch off delivery there first.`,
    );
  }

  /** Changes take turns, so a fee can't disappear while a district is being switched on. */
  private async save(work: (tx: Tx) => Promise<string>) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('delivery'))`;
        return this.load(tx, await work(tx));
      }, SAVE_OPTIONS);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('You already have a place with that name.');
      throw error;
    }
  }

  private async load(tx: Tx, id: string): Promise<AdminDeliveryRegion> {
    const region = await tx.deliveryRegion.findUnique({
      where: { id },
      select: regionSelect,
    });
    if (!region) throw this.missing();
    return region;
  }

  private missing() {
    return new NotFoundException(
      'This place no longer exists. Reload the page.',
    );
  }
}

/** Leaves out fields that weren't sent, so they don't overwrite saved values. */
function defined<T extends object>(fields: T) {
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  ) as { [K in keyof T]?: Exclude<T[K], undefined> };
}
