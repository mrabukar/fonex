import { SOMALIA } from "@fonex/shared";

/** Asks the browser where the shopper is. The answer never leaves the browser. */
export function findMe() {
  return new Promise<[latitude: number, longitude: number] | "refused" | "outside" | "unknown">(
    (resolve) => {
      if (!navigator.geolocation) return resolve("unknown");
      navigator.geolocation.getCurrentPosition(
        ({ coords: { latitude, longitude } }) =>
          resolve(
            latitude > SOMALIA.south &&
              latitude < SOMALIA.north &&
              longitude > SOMALIA.west &&
              longitude < SOMALIA.east
              ? [latitude, longitude]
              : "outside",
          ),
        (error) => resolve(error.code === error.PERMISSION_DENIED ? "refused" : "unknown"),
        { timeout: 12_000, maximumAge: 300_000 },
      );
    },
  );
}
