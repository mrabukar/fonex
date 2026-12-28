import { toOrderNumber, toPhone } from '@fonex/shared';
import { newOrderNumber } from './order-number';

describe('toPhone', () => {
  it.each([
    '612345678',
    '0612345678',
    '061 234 5678',
    '252612345678',
    '+252 61 234 5678',
    '+252-(0)61-234-5678',
    '00252612345678',
  ])('saves %s as one format', (text) => {
    expect(toPhone(text)).toBe('+252612345678');
  });

  it('keeps numbers from other countries', () => {
    expect(toPhone('+44 7911 123456')).toBe('+447911123456');
    expect(toPhone('00254712345678')).toBe('+254712345678');
  });

  it.each(['', '61234567', '61234567890', '+25261234567', 'call me', '+1'])(
    'refuses "%s"',
    (text) => {
      expect(toPhone(text)).toBeNull();
    },
  );
});

it.each(['FX-7K3M9Q', 'fx 7k3m9q', ' 7K3M9Q ', 'FX7K3M9Q', 'FX - 7K3 M9Q'])(
  'reads %s as an order number',
  (text) => expect(toOrderNumber(text)).toBe('FX-7K3M9Q'),
);

it('keeps an order number that itself starts with FX', () => {
  expect(toOrderNumber('FXK3M9')).toBe('FX-FXK3M9');
  expect(toOrderNumber('FX-FXK3M9')).toBe('FX-FXK3M9');
});

it.each(['', 'FX', 'FX-7K3M9', 'FX-7K3M9QQ', '7K3M9Q22'])(
  'refuses "%s" as an order number',
  (text) => expect(toOrderNumber(text)).toBeNull(),
);

it('makes order numbers without easily confused letters', () => {
  const numbers = Array.from({ length: 500 }, newOrderNumber);
  for (const number of numbers)
    expect(number).toMatch(/^FX-[2-9A-HJKMNP-Z]{6}$/);
  expect(new Set(numbers).size).toBe(500);
});
