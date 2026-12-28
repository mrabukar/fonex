import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * The secret part of a tracking link. It is worked out from the order number and the server's
 * secret, so it isn't saved anywhere. Null when the server has no secret.
 */
export function trackKey(number: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return null;
  return createHmac('sha256', secret)
    .update(`track-order:${number}`)
    .digest('hex')
    .slice(0, 32);
}

export function isTrackKey(number: string, key: string) {
  const right = trackKey(number);
  return (
    right !== null &&
    right.length === key.length &&
    timingSafeEqual(Buffer.from(right), Buffer.from(key))
  );
}
