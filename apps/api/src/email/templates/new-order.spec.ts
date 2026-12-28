import {
  newOrderHtml,
  newOrderSubject,
  newOrderText,
  type NewOrder,
} from './new-order';

const order: NewOrder = {
  number: 'FX-7K3M9Q',
  stage: 'to_confirm',
  customerName: 'Hodan <b>Nur</b>',
  customerPhone: '+252612345678',
  customerEmail: null,
  deliveryType: 'deliver',
  region: 'Awdal',
  district: 'Borama',
  branchName: null,
  landmark: 'Near the "old" market',
  note: null,
  subtotalCents: 123800,
  deliveryCents: 300,
  totalCents: 124100,
  payMethod: 'on_delivery',
  payState: 'later',
  paidCents: 0,
  createdAt: '2026-12-28T09:05:00Z',
  items: [
    {
      id: '1',
      productId: 'p',
      name: 'Nuur X1',
      colour: 'Coral',
      size: '',
      imageUrl: '',
      tile: '',
      unitCents: 61900,
      quantity: 2,
    },
  ],
};
const url = 'https://example.com/admin/orders/FX-7K3M9Q';

describe('the new order email', () => {
  it('says what was ordered, what to collect and where it goes', () => {
    expect(newOrderSubject(order)).toBe(
      'New order FX-7K3M9Q: $1,241.00, delivery to Borama',
    );
    const text = newOrderText(order, url);
    expect(text).toContain('061 234 5678');
    expect(text).toContain('2 × Nuur X1, Coral: $1,238.00');
    expect(text).toContain('Delivery to Borama, Awdal\nNear the "old" market');
    expect(text).toContain(url);
    expect(text).not.toContain('null');
  });

  it('shows what a customer typed as text, never as HTML', () => {
    const html = newOrderHtml(order, url);
    expect(html).toContain('Hodan &lt;b&gt;Nur&lt;/b&gt;');
    expect(html).not.toContain('<b>Nur</b>');
    expect(html).toContain('12:05, Mogadishu time');
    expect(html).not.toContain('null');
  });

  it('names the branch for in-store pickup', () => {
    const pickup: NewOrder = {
      ...order,
      deliveryType: 'collect',
      region: null,
      district: null,
      landmark: null,
      branchName: 'Main Branch',
      deliveryCents: 0,
    };
    expect(newOrderSubject(pickup)).toContain('pickup at Main Branch');
    expect(newOrderText(pickup, url)).toContain('Pickup: Free');
    expect(newOrderHtml(pickup, url)).toContain(
      'In-store pickup at Main Branch',
    );
  });
});
