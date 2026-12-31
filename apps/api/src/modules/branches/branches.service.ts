import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  branchNeeds,
  type AdminBranch,
  type BranchInput,
  type BranchProductsInput,
  type ShopBranch,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { shopBranchSelect } from '../catalogue/catalogue.mapper';
import { PhotosService } from '../catalogue/photos.service';

type Tx = Prisma.TransactionClient;

// The development database is far away, so a few round trips can take seconds.
const SAVE_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

const shape = {
  omit: { createdAt: true, updatedAt: true },
  include: { _count: { select: { products: true } } },
} as const;
type Row = Prisma.BranchGetPayload<typeof shape>;

const toAdminBranch = ({ _count, ...branch }: Row): AdminBranch => ({
  ...branch,
  productCount: _count.products,
});

@Injectable()
export class BranchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  /** The first branch added comes first. */
  async findAll(): Promise<AdminBranch[]> {
    const rows = await this.prisma.branch.findMany({
      ...shape,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toAdminBranch);
  }

  /** For shoppers, in the same order. */
  findActive(): Promise<ShopBranch[]> {
    return this.prisma.branch.findMany({
      where: { active: true },
      select: shopBranchSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async findOne(id: string): Promise<AdminBranch> {
    const row = await this.prisma.branch.findUnique({
      where: { id },
      ...shape,
    });
    if (!row) throw this.missing();
    return toAdminBranch(row);
  }

  async create(input: BranchInput): Promise<AdminBranch> {
    if (input.imageUrl)
      this.photos.assertUploaded('branches', [input.imageUrl]);
    return toAdminBranch(
      await this.namesTaken(() =>
        this.prisma.branch.create({ data: input, ...shape }),
      ),
    );
  }

  async update(id: string, input: BranchInput): Promise<AdminBranch> {
    if (input.imageUrl)
      this.photos.assertUploaded('branches', [input.imageUrl]);
    const [before, after] = await this.namesTaken(() =>
      this.prisma.$transaction(
        async (tx) => [
          await this.lock(tx, id),
          await tx.branch.update({ where: { id }, data: input, ...shape }),
        ],
        SAVE_OPTIONS,
      ),
    );
    if (before.imageUrl && before.imageUrl !== after.imageUrl)
      await this.photos.discard([before.imageUrl]);
    return toAdminBranch(after);
  }

  setActive(id: string, active: boolean): Promise<AdminBranch> {
    return this.prisma.$transaction(async (tx) => {
      const branch = await this.lock(tx, id);
      const needs = active ? branchNeeds(branch).map((need) => need.label) : [];
      if (needs.length)
        throw new ConflictException(
          `${branch.name} can’t be shown yet. Add ${new Intl.ListFormat('en').format(needs)} first.`,
        );
      return toAdminBranch(
        await tx.branch.update({ where: { id }, data: { active }, ...shape }),
      );
    }, SAVE_OPTIONS);
  }

  async findProducts(id: string): Promise<string[]> {
    await this.findOne(id);
    return this.productIds(this.prisma, id);
  }

  changeProducts(id: string, { add, remove }: BranchProductsInput) {
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, id);
      const ids = [...new Set(add)];
      if (
        (await tx.product.count({ where: { id: { in: ids } } })) !== ids.length
      )
        throw new ConflictException(
          'One of these products was deleted. Reload the page.',
        );
      await tx.productBranch.deleteMany({
        where: { branchId: id, productId: { in: remove } },
      });
      await tx.productBranch.createMany({
        data: ids.map((productId) => ({ productId, branchId: id })),
        skipDuplicates: true,
      });
      return this.productIds(tx, id);
    }, SAVE_OPTIONS);
  }

  private async productIds(db: Tx, branchId: string) {
    const rows = await db.productBranch.findMany({
      where: { branchId },
      select: { productId: true },
      orderBy: { productId: 'asc' },
    });
    return rows.map((row) => row.productId);
  }

  /** Changes to one branch take turns, so it can't lose a detail while being switched on. */
  private async lock(tx: Tx, id: string) {
    await tx.$queryRaw`SELECT 1 FROM "branch" WHERE "id" = ${id} FOR UPDATE`;
    const branch = await tx.branch.findUnique({ where: { id }, ...shape });
    if (!branch) throw this.missing();
    return branch;
  }

  private async namesTaken<T>(save: () => Promise<T>) {
    try {
      return await save();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'You already have a branch with that name.',
        );
      throw error;
    }
  }

  private missing() {
    return new NotFoundException(
      'This branch no longer exists. Reload the page.',
    );
  }
}
