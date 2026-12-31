import "leaflet/dist/leaflet.css";
import { SOMALIA } from "@fonex/shared";
import L from "leaflet";
import { outline } from "@/lib/place-positions";

/** The free OpenStreetMap map. Its name must stay visible on it. */
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const CREDIT =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

/** The country itself, for the first view. */
export const COUNTRY = L.latLngBounds([-1.7, 41], [12, 51.4]);
export const LIMITS = L.latLngBounds([SOMALIA.south, SOMALIA.west], [SOMALIA.north, SOMALIA.east]);
/** The outline is rough, so it goes away before it could look wrong beside a border town. */
const OUTLINE_UNTIL = 8;

/** A street map that opens on Somalia. Call remove() on the map when done. */
export function somaliaMap(
  box: HTMLElement,
  onOffline: (offline: boolean) => void,
  options?: L.MapOptions,
) {
  const map = L.map(box, {
    zoomControl: false,
    scrollWheelZoom: false,
    minZoom: 5,
    maxZoom: 19,
    maxBounds: LIMITS.pad(0.4),
    maxBoundsViscosity: 0.8,
    ...options,
  }).fitBounds(COUNTRY);
  map.attributionControl.setPrefix(false);
  const tiles = L.tileLayer(TILES, { maxZoom: 19, attribution: CREDIT }).addTo(map);
  let loaded = false;
  tiles.on("tileload", () => {
    loaded = true;
    onOffline(false);
  });
  tiles.on("tileerror", () => {
    if (!loaded) onOffline(true);
  });
  // The wheel scrolls the page until the map is in use.
  map.on("focus", () => map.scrollWheelZoom.enable());
  map.on("blur", () => map.scrollWheelZoom.disable());
  const resized = new ResizeObserver(() => map.invalidateSize());
  resized.observe(box);
  map.on("unload", () => resized.disconnect());
  return { map, tiles };
}

/** Fades everywhere outside Somalia. */
export function fadeAround(map: L.Map) {
  const around = L.polygon(
    [
      [
        [-60, -90],
        [-60, 180],
        [75, 180],
        [75, -90],
      ],
      outline,
    ],
    { className: "around", interactive: false },
  ).addTo(map);
  map.on("zoomend", () => {
    if (map.getZoom() <= OUTLINE_UNTIL) around.addTo(map);
    else around.remove();
  });
}
