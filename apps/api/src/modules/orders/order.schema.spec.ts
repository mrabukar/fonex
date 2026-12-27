import { toPhone } from '@fonex/shared';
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

it('makes order numbers without easily confused letters', () => {
  const numbers = Array.from({ length: 500 }, newOrderNumber);
  for (const number of numbers)
    expect(number).toMatch(/^FX-[2-9A-HJKMNP-Z]{6}$/);
  expect(new Set(numbers).size).toBe(500);
});
