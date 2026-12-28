import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type PayAccount as Row } from '@prisma/client';
import {
  wallets,
  walletValues,
  type AdminPayments,
  type PayAccountInput,
  type ShopWallet,
  type Wallet,
} from '@fonex/shared';
import { EmailService } from '../../email/email.service';
import { phoneText } from '../../email/templates/layout';
import { PrismaService } from '../../prisma/prisma.service';

type Who = { id: string; name: string };

// The development database is far away, so a few round trips can take seconds.
const SAVE_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

const by = (who: Who, text: string) => ({
  text,
  userId: who.id,
  userName: who.name,
});

/** Where customers send their money. Only the team can see or change the numbers here. */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async findForShoppers(): Promise<ShopWallet[]> {
    const accounts = await this.prisma.payAccount.findMany({
      where: { active: true },
      select: { wallet: true, branchId: true },
    });
    return walletValues.flatMap((wallet) => {
      const own = accounts.filter((a) => a.wallet === wallet);
      if (!own.length) return [];
      return {
        wallet,
        main: own.some((a) => a.branchId === null),
        branchIds: own.flatMap((a) => a.branchId ?? []),
      };
    });
  }

  /**
   * The number for each wallet an order can be paid with. A pickup pays its own branch, and the
   * main number when that branch has none.
   */
  async findForOrder(branchId: string | null) {
    const accounts = await this.prisma.payAccount.findMany({
      where: {
        active: true,
        OR: [{ branchId: null }, ...(branchId ? [{ branchId }] : [])],
      },
      select: {
        wallet: true,
        branchId: true,
        receiver: true,
        holderName: true,
      },
    });
    const found = new Map<Wallet, { receiver: string; holderName: string }>();
    for (const wallet of walletValues) {
      const own = accounts.filter((a) => a.wallet === wallet);
      const account = own.find((a) => a.branchId !== null) ?? own[0];
      if (account)
        found.set(wallet, {
          receiver: account.receiver,
          holderName: account.holderName,
        });
    }
    return found;
  }

  async findForAdmin(): Promise<AdminPayments> {
    const [accounts, branches, changes] = await Promise.all([
      this.prisma.payAccount.findMany({
        omit: { createdAt: true, updatedAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.branch.findMany({
        select: { id: true, name: true, city: true, phone: true, active: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.payAccountChange.findMany({
        select: { id: true, text: true, userName: true, createdAt: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
      }),
    ]);
    return {
      // The database allows only wallets here.
      accounts: accounts.map((a) => ({ ...a, wallet: a.wallet as Wallet })),
      branches,
      changes,
    };
  }

  /** A new number is off until it is tested, so a typing mistake never costs a customer money. */
  async save(input: PayAccountInput, who: Who): Promise<AdminPayments> {
    const { wallet, branchId, receiver, holderName } = input;
    const text = await this.prisma
      .$transaction(async (tx) => {
        const name = `${wallets[wallet].name}, ${await this.placeName(tx, branchId)}`;
        const before = await this.lock(tx, { wallet, branchId });
        if (!before) {
          const text = `${name}: added ${phoneText(receiver)}, ${holderName}`;
          await tx.payAccount.create({
            data: { ...input, changes: { create: by(who, text) } },
          });
          return text;
        }
        const moved = before.receiver !== receiver;
        const texts = [
          moved &&
            `${phoneText(before.receiver)} changed to ${phoneText(receiver)}`,
          before.holderName !== holderName &&
            `name ${before.holderName} changed to ${holderName}`,
        ].filter(Boolean);
        if (!texts.length) return null;
        const text = `${name}: ${texts.join(', ')}`;
        await tx.payAccount.update({
          where: { id: before.id },
          data: {
            receiver,
            holderName,
            ...(moved && { testedAt: null, active: false }),
            changes: { create: by(who, text) },
          },
        });
        return text;
      }, SAVE_OPTIONS)
      .catch((error) => {
        // Someone added the same one a moment earlier.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        )
          throw this.changed();
        throw error;
      });
    this.tellTeam(text, who);
    return this.findForAdmin();
  }

  markTested(id: string, receiver: string, who: Who) {
    return this.set(id, who, 'tested and switched on', (account) => {
      if (account.receiver !== receiver) throw this.changed();
      return { testedAt: new Date(), active: true };
    });
  }

  setActive(id: string, active: boolean, who: Who) {
    return this.set(id, who, `switched ${active ? 'on' : 'off'}`, (account) => {
      if (active && !account.testedAt)
        throw new ConflictException(
          'Test this number first, with a real payment of $1.',
        );
      return { active };
    });
  }

  private async set(
    id: string,
    who: Who,
    what: string,
    decide: (account: Row) => { testedAt?: Date; active: boolean },
  ): Promise<AdminPayments> {
    const text = await this.prisma.$transaction(async (tx) => {
      const account = await this.lock(tx, { id });
      if (!account) throw new NotFoundException('We can’t find that number.');
      const data = decide(account);
      if (account.active === data.active && !data.testedAt) return null;
      const place = await this.placeName(tx, account.branchId);
      const text = `${wallets[account.wallet as Wallet].name}, ${place}: ${phoneText(account.receiver)} ${what}`;
      await tx.payAccount.update({
        where: { id },
        data: { ...data, changes: { create: by(who, text) } },
      });
      return text;
    }, SAVE_OPTIONS);
    this.tellTeam(text, who);
    return this.findForAdmin();
  }

  /** Changes to one number take turns. */
  private async lock(
    tx: Prisma.TransactionClient,
    where: Prisma.PayAccountWhereInput,
  ) {
    const found = await tx.payAccount.findFirst({
      where,
      select: { id: true },
    });
    if (!found) return null;
    await tx.$queryRaw`SELECT 1 FROM "pay_account" WHERE "id" = ${found.id} FOR UPDATE`;
    return tx.payAccount.findUniqueOrThrow({ where: { id: found.id } });
  }

  private async placeName(
    tx: Prisma.TransactionClient,
    branchId: string | null,
  ) {
    if (!branchId) return 'main number';
    const branch = await tx.branch.findUnique({
      where: { id: branchId },
      select: { name: true },
    });
    if (!branch) throw new NotFoundException('We can’t find that branch.');
    return branch.name;
  }

  /** Everyone who gets the order emails hears about it, so a changed number can't go unnoticed. */
  private tellTeam(text: string | null, { name }: Who) {
    if (!text) return;
    void this.email
      .sendPayAccountChanged({ text, userName: name })
      .catch((error) =>
        this.logger.warn(`The email about “${text}” was not sent: ${error}`),
      );
  }

  private changed() {
    return new ConflictException(
      'Someone else just changed this number. Load the page again.',
    );
  }
}
