import { itemDetails } from "@/components/shop/order-items";
import { date, price, total } from "@/lib/format";
import { supportPhone } from "@/lib/mock/settings";
import type { Placed } from "./last-order";

const WIDTH = 1080;
const EDGE = 72;
const PAD = 56;
const LEFT = EDGE + PAD;
const RIGHT = WIDTH - EDGE - PAD;
/** Longer orders end with "and 3 more". */
const MOST = 8;

function loadLogo() {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = "/shop/logo.webp";
  });
}

/** Draws the ticket as a PNG. Product photos stay out, because they come from another address. */
export async function ticketPicture({ order, place }: Placed) {
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  const logo = await loadLogo();
  const style = getComputedStyle(document.querySelector(".fx")!);
  const body = style.fontFamily;
  const display = getComputedStyle(document.querySelector(".fx .disp")!).fontFamily;

  const text = (
    words: string,
    x: number,
    y: number,
    font: string,
    colour = "#0b1226",
    align: CanvasTextAlign = "left",
  ) => {
    pen.font = font;
    pen.fillStyle = colour;
    pen.textAlign = align;
    pen.fillText(words, x, y);
  };
  const wrap = (words: string, font: string, width: number) => {
    pen.font = font;
    const lines = [""];
    for (const word of words.split(/\s+/)) {
      const longer = `${lines[lines.length - 1]} ${word}`.trim();
      if (pen.measureText(longer).width <= width) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    return lines.filter(Boolean);
  };
  const cut = (words: string, font: string, width: number) => {
    pen.font = font;
    if (pen.measureText(words).width <= width) return words;
    let short = words;
    while (short && pen.measureText(`${short}…`).width > width) short = short.slice(0, -1);
    return `${short.trimEnd()}…`;
  };

  const collect = order.deliveryType === "collect";
  const shown = order.items.slice(0, MOST);
  const more = order.items.length - shown.length;
  const where = wrap(place, `700 34px ${body}`, RIGHT - LEFT);
  const top = 330;
  const tear = top + 280 + shown.length * 96 + (more ? 56 : 0);
  const bottom = tear + 110 + where.length * 46 + 170;
  canvas.width = WIDTH;
  canvas.height = bottom + 150;

  pen.fillStyle = "#12144f";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  if (logo) pen.drawImage(logo, WIDTH / 2 - 60, 56, 120, (120 * logo.height) / logo.width);
  text("Your order is in.", WIDTH / 2, 262, `600 56px ${display}`, "#fff", "center");

  pen.fillStyle = "#fff";
  pen.beginPath();
  pen.roundRect(EDGE, top, WIDTH - EDGE * 2, bottom - top, 40);
  pen.fill();

  text("Order number", LEFT, top + 84, `500 30px ${body}`, "#4c566f");
  text(date(String(order.createdAt)), RIGHT, top + 84, `500 30px ${body}`, "#4c566f", "right");
  text(order.number, LEFT, top + 168, `600 76px ${display}`);

  let y = top + 268;
  for (const item of shown) {
    const cost = price((item.unitCents * item.quantity) / 100);
    text(cost, RIGHT, y, `700 34px ${body}`, "#0b1226", "right");
    const room = RIGHT - LEFT - pen.measureText(cost).width - 32;
    text(cut(item.name, `700 34px ${body}`, room), LEFT, y, `700 34px ${body}`);
    const details = itemDetails({ ...item, unitPrice: 0, image: "", tile: undefined });
    text(cut(details, `500 28px ${body}`, room), LEFT, y + 40, `500 28px ${body}`, "#4c566f");
    y += 96;
  }
  if (more) text(`and ${more} more`, LEFT, y, `500 30px ${body}`, "#4c566f");

  pen.strokeStyle = "#c6cee4";
  pen.lineWidth = 4;
  pen.setLineDash([14, 14]);
  pen.beginPath();
  pen.moveTo(EDGE + 44, tear);
  pen.lineTo(WIDTH - EDGE - 44, tear);
  pen.stroke();
  pen.fillStyle = "#12144f";
  for (const x of [EDGE, WIDTH - EDGE]) {
    pen.beginPath();
    pen.arc(x, tear, 26, 0, Math.PI * 2);
    pen.fill();
  }

  text(collect ? "Collect from" : "Deliver to", LEFT, tear + 76, `500 30px ${body}`, "#4c566f");
  where.forEach((line, i) => text(line, LEFT, tear + 122 + i * 46, `700 34px ${body}`));
  text(
    collect ? "Pay when you collect" : "Pay on delivery",
    LEFT,
    bottom - 58,
    `500 30px ${body}`,
    "#4c566f",
  );
  text(
    total(order.totalCents / 100),
    RIGHT,
    bottom - 52,
    `600 64px ${display}`,
    "#0b1226",
    "right",
  );
  text(
    `Questions? ${supportPhone.label}`,
    WIDTH / 2,
    bottom + 88,
    `500 32px ${body}`,
    "#c3cadd",
    "center",
  );

  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
}
