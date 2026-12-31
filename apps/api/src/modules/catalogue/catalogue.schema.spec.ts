import { catalogueProductSchema } from '@fonex/shared';

const phone = {
  name: 'KXD A5',
  categoryId: 'phones',
  visible: true,
  colours: [{ name: 'Orange', swatch: '#F0681E', images: ['a.webp'] }],
  sizes: [{ label: '4+64GB', priceCents: 11900 }],
};

function problems(change: object) {
  const result = catalogueProductSchema.safeParse({ ...phone, ...change });
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'));
}

describe('product input rules', () => {
  it('accepts a complete product', () => {
    expect(problems({})).toEqual([]);
  });

  it.each([
    ['no colours', { colours: [] }],
    ['no photo', { colours: [{ name: 'Orange', swatch: '#F0681E' }] }],
    ['no sizes', { sizes: [] }],
    ['a size without a price', { sizes: [{ label: '' }] }],
  ])('refuses to show a product with %s, but saves it hidden', (_, change) => {
    expect(problems(change)).toEqual(['visible']);
    expect(problems({ ...change, visible: false })).toEqual([]);
  });

  it('shows a product without prices when the price is on request', () => {
    expect(problems({ sizes: [{ label: '' }], priceOnRequest: true })).toEqual(
      [],
    );
  });

  it.each([
    ['the same as the price', 11900, 11900],
    ['lower than the price', 11900, 9900],
    ['set without a price', null, 9900],
  ])('refuses an old price that is %s', (_, priceCents, oldPriceCents) => {
    expect(
      problems({
        visible: false,
        sizes: [{ label: '', priceCents, oldPriceCents }],
      }),
    ).toEqual(['sizes.0.oldPriceCents']);
  });

  it.each([0, -1, 119.5])('refuses a price of %s cents', (priceCents) => {
    expect(problems({ sizes: [{ label: '', priceCents }] })).toContain(
      'sizes.0.priceCents',
    );
  });

  it('refuses the same colour twice, ignoring case', () => {
    const colours = ['Navy', 'navy'].map((name) => ({
      name,
      swatch: '#008',
      images: ['a.webp'],
    }));
    expect(problems({ colours })).toEqual(['colours.1.name']);
  });

  it('needs a name for every size when there are several', () => {
    const sizes = ['', '4+64GB'].map((label) => ({ label, priceCents: 100 }));
    expect(problems({ sizes })).toEqual(['sizes.0.label']);
  });

  it('accepts two-tone swatches but nothing that loads a file', () => {
    const colours = (swatch: string) => ({
      colours: [{ name: 'Two-tone', swatch, images: ['a.webp'] }],
    });
    expect(
      problems(colours('linear-gradient(135deg, #000 50%, #fff 50%)')),
    ).toEqual([]);
    expect(problems(colours('url(https://example.com/x.png)'))).toEqual([
      'colours.0.swatch',
    ]);
  });

  it('needs one photo in all, not one for every colour', () => {
    const colours = [
      { name: 'Orange', swatch: '#F0681E' },
      { name: 'Navy', swatch: '#262A5C', images: ['a.webp'] },
    ];
    expect(problems({ colours })).toEqual([]);
  });

  it('takes up to 8 different photos for a colour', () => {
    const colours = (images: string[]) => ({
      colours: [{ name: 'Orange', swatch: '#F0681E', images }],
    });
    const nine = Array.from({ length: 9 }, (_, i) => `${i}.webp`);
    expect(problems(colours(nine.slice(1)))).toEqual([]);
    expect(problems(colours(nine))).toEqual(['colours.0.images']);
    expect(problems(colours(['a.webp', 'a.webp']))).toEqual([
      'colours.0.images',
    ]);
  });

  it('refuses a switch for a colour or size that is not on the product', () => {
    expect(
      problems({ unavailable: [{ colour: 'Pink', size: '4+64GB' }] }),
    ).toEqual(['unavailable.0']);
  });
});
