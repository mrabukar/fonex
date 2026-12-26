import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { branchNeeds, type AdminBranch, type BranchInput } from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { PhotosService } from '../catalogue/photos.service';

type Tx = Prisma.TransactionClient;

// The development database is far away, so a few round trips can take seconds.
const SAVE_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

const omit = { createdAt: true, updatedAt: true } as const;

@Injectable()
export class BranchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  /** The first branch added comes first. */
  findAll(): Promise<AdminBranch[]> {
    return this.prisma.branch.findMany({
      omit,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async findOne(id: string): Promise<AdminBranch> {
    const branch = await this.prisma.branch.findUnique({ where: { id }, omit });
    if (!branch) throw this.missing();
    return branch;
  }

  async create(input: BranchInput): Promise<AdminBranch> {
    if (input.imageUrl)
      this.photos.assertUploaded('branches', [input.imageUrl]);
    return this.namesTaken(() =>
      this.prisma.branch.create({ data: input, omit }),
    );
  }

  async update(id: string, input: BranchInput): Promise<AdminBranch> {
    if (input.imageUrl)
      this.photos.assertUploaded('branches', [input.imageUrl]);
    const [before, after] = await this.namesTaken(() =>
      this.prisma.$transaction(
        async (tx) => [
          await this.lock(tx, id),
          await tx.branch.update({ where: { id }, data: input, omit }),
        ],
        SAVE_OPTIONS,
      ),
    );
    if (before.imageUrl && before.imageUrl !== after.imageUrl)
      await this.photos.discard([before.imageUrl]);
    return after;
  }

  setActive(id: string, active: boolean): Promise<AdminBranch> {
    return this.prisma.$transaction(async (tx) => {
      const branch = await this.lock(tx, id);
      const needs = active ? branchNeeds(branch).map((need) => need.label) : [];
      if (needs.length)
        throw new ConflictException(
          `${branch.name} can’t be shown yet. Add ${new Intl.ListFormat('en').format(needs)} first.`,
        );
      return tx.branch.update({ where: { id }, data: { active }, omit });
    }, SAVE_OPTIONS);
  }

  /** Changes to one branch take turns, so it can't lose a detail while being switched on. */
  private async lock(tx: Tx, id: string): Promise<AdminBranch> {
    await tx.$queryRaw`SELECT 1 FROM "branch" WHERE "id" = ${id} FOR UPDATE`;
    const branch = await tx.branch.findUnique({ where: { id }, omit });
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
