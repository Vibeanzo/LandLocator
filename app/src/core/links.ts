/** Hand-off links for maps apps and the text used when sharing. */
const c = (n: number) => n.toFixed(6);

export const googleNavigate = (lat: number, lon: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${c(lat)},${c(lon)}&travelmode=driving`;
export const googlePin = (lat: number, lon: number) =>
  `https://www.google.com/maps/search/?api=1&query=${c(lat)},${c(lon)}`;
export const wazeNavigate = (lat: number, lon: number) =>
  `https://waze.com/ul?ll=${c(lat)},${c(lon)}&navigate=yes`;
export const appleMaps = (lat: number, lon: number, label: string) =>
  `https://maps.apple.com/?ll=${c(lat)},${c(lon)}&q=${encodeURIComponent(label)}`;
/** Android "open with" any maps app. */
export const geoUri = (lat: number, lon: number, label: string) =>
  `geo:${c(lat)},${c(lon)}?q=${c(lat)},${c(lon)}(${encodeURIComponent(label)})`;

export const coordText = (lat: number, lon: number) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

export function shareText(o: { name?: string; lld: string; lat: number; lon: number; note?: string }): string {
  return [o.name, o.lld, coordText(o.lat, o.lon), o.note, googlePin(o.lat, o.lon)].filter(Boolean).join('\n');
}
