import { randomInt } from 'node:crypto';

// Without 0, O, 1, I and L, which are easily confused when read out.
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** Random, so nobody can guess another order or count how many there are. */
export const newOrderNumber = () =>
  `FX-${Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`;
