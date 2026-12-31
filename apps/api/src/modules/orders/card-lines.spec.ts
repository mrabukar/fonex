import { cardLines } from './card-payments.service';

const order = {
  paidCents: 0,
  totalCents: 16500,
  deliveryCents: 300,
  district: 'Baydhabo',
  region: 'Bay',
  items: [
    {
      name: 'Nuur X1',
      colour: 'Coral',
      size: '6+128GB',
      imageUrl: 'https://photos.example/nuur.png',
      unitCents: 15900,
      quantity: 1,
    },
    {
      name: 'Fast charger',
      colour: 'White',
      size: '',
      imageUrl: '',
      unitCents: 150,
      quantity: 2,
    },
  ],
};
const sum = (lines: ReturnType<typeof cardLines>) =>
  lines.reduce((total, l) => total + l.unitCents * l.quantity, 0);

describe('cardLines', () => {
  it('lists each item and the delivery', () => {
    const lines = cardLines('FX-AB12CD', order);
    expect(lines.map((l) => [l.name, l.detail, l.quantity])).toEqual([
      ['Nuur X1', 'Coral, 6+128GB', 1],
      ['Fast charger', 'White', 2],
      ['Delivery', 'Baydhabo, Bay', 1],
    ]);
    expect(sum(lines)).toBe(16500);
  });

  it('leaves out a free delivery', () => {
    const free = { ...order, deliveryCents: 0, totalCents: 16200 };
    expect(cardLines('FX-AB12CD', free).map((l) => l.name)).toEqual([
      'Nuur X1',
      'Fast charger',
    ]);
  });

  it('asks only for the rest when part is paid', () => {
    const lines = cardLines('FX-AB12CD', { ...order, paidCents: 5000 });
    expect(lines).toEqual([
      expect.objectContaining({
        name: 'The rest of order FX-AB12CD',
        detail: '$50.00 is paid already',
        unitCents: 11500,
        quantity: 1,
      }),
    ]);
  });

  it('never charges a different amount than the order', () => {
    const odd = { ...order, totalCents: 16000 };
    const lines = cardLines('FX-AB12CD', odd);
    expect(lines).toHaveLength(1);
    expect(sum(lines)).toBe(16000);
  });
});
