import { slugify } from '@fonex/shared';

/** Adds -2, -3 and so on until nothing else uses the slug. */
export function pickSlug(
  name: string,
  fallback: string,
  taken: (string | null)[],
) {
  const base = slugify(name) || fallback;
  let slug = base;
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}
