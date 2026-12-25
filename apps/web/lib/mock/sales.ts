// Made-up sales, for the dashboard only.

export type SalesDay = { date: string; taken: number; orders: number };

const taken = [
  340, 480, 410, 560, 300, 620, 510, 440, 580, 390, 660, 720, 490, 530, 370, 610, 780, 550, 460,
  690, 580, 430, 740, 460, 620, 380, 710, 550, 880, 640,
];
const last = Date.UTC(2026, 11, 25);

export const salesDays: SalesDay[] = taken.map((amount, i) => ({
  date: new Date(last - (taken.length - 1 - i) * 86400000).toISOString(),
  taken: amount,
  orders: Math.round(amount / 62),
}));

export const bestSellers: { productId: string; week: number; month: number }[] = [
  { productId: "kxd-a5", week: 14, month: 52 },
  { productId: "t-clip-210", week: 11, month: 47 },
  { productId: "kxd-15c", week: 9, month: 38 },
  { productId: "white-laser-flashlight", week: 7, month: 21 },
  { productId: "fonex-105", week: 6, month: 29 },
];
