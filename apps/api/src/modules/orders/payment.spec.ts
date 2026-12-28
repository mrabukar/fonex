import {
  dialCode,
  orderMethodSchema,
  orderPaidSchema,
  payReceivedSchema,
  toReceiver,
} from '@fonex/shared';

describe('payment rules', () => {
  const to = '+252772000043';

  it('makes the code customers dial', () => {
    expect(dialCode('evc_plus', to, 19200)).toBe('*712*772000043*192#');
    expect(dialCode('zaad', '+252634000000', 100)).toBe('*880*634000000*1#');
  });

  it('gives no code when it could send the wrong amount or to the wrong place', () => {
    // Phones can drop the dot, and 4.50 would become 450.
    expect(dialCode('evc_plus', to, 450)).toBeNull();
    expect(dialCode('evc_plus', to, 0)).toBeNull();
    expect(dialCode('edahab', '+252620000000', 100)).toBeNull();
    expect(dialCode('premier_wallet', '1234', 100)).toBeNull();
  });

  it('only takes numbers that can receive the money', () => {
    expect(toReceiver('evc_plus', '252-77-2000043')).toBe(to);
    expect(toReceiver('evc_plus', '0634000000')).toBeNull();
    expect(toReceiver('evc_plus', '+447700900123')).toBeNull();
    expect(toReceiver('premier_wallet', '12 34')).toBe('1234');
  });

  it('still needs proof that it is the customer', () => {
    const number = 'FX-7K3M9Q';
    const from = '0612345678';
    expect(orderPaidSchema.safeParse({ number, from }).success).toBe(false);
    expect(
      orderPaidSchema.parse({ number, from, phone: '0612345678' }),
    ).toMatchObject({ number, from: '+252612345678', phone: '+252612345678' });
    expect(
      orderMethodSchema.safeParse({ number, phone: from, method: 'cash' })
        .success,
    ).toBe(false);
  });

  it('never saves an empty or half-cent payment', () => {
    const ok = (amountCents: number) =>
      payReceivedSchema.safeParse({ paidCents: 0, amountCents }).success;
    expect([ok(1), ok(0), ok(-5), ok(1.5)]).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });
});
