/** The small map under a result: satellite imagery by default, street map as an option. */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MapStyle } from './storage';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const ESRI_ATTR = 'Imagery &copy; Esri, Maxar, Earthstar Geographics';

function layersFor(style: MapStyle): L.Layer[] {
  if (style === 'street') {
    return [L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
    })];
  }
  return [
    L.tileLayer(`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, attribution: ESRI_ATTR }),
    // Roads and place names over the imagery, so the way in is readable.
    L.tileLayer(`${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19 }),
    L.tileLayer(`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19 }),
  ];
}

const pinIcon = L.divIcon({
  className: 'pin',
  html: '<svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 43s15-13 15-26A15 15 0 1 0 2 17c0 13 15 26 15 26z" fill="var(--brand)" stroke="#fff" stroke-width="2"/><circle cx="17" cy="17" r="6" fill="var(--accent)"/></svg>',
  iconSize: [34, 44],
  iconAnchor: [17, 43],
});

export class ResultMap {
  private map: L.Map;
  private base: L.Layer[] = [];
  private shapes = L.layerGroup();

  constructor(el: HTMLElement, style: MapStyle) {
    this.map = L.map(el, { zoomControl: false, attributionControl: true });
    this.map.attributionControl.setPrefix(false);
    this.shapes.addTo(this.map);
    this.setStyle(style);
  }

  setStyle(style: MapStyle) {
    this.base.forEach((l) => this.map.removeLayer(l));
    this.base = layersFor(style);
    this.base.forEach((l) => { l.addTo(this.map); (l as L.TileLayer).bringToBack?.(); });
  }

  show(lat: number, lon: number, outline: [number, number][] | null, accent: string, brand: string) {
    this.shapes.clearLayers();
    if (outline) {
      L.polygon(outline, { color: accent, weight: 3, fillColor: accent, fillOpacity: 0.18 }).addTo(this.shapes);
      L.polygon(outline, { color: brand, weight: 1, fill: false, dashArray: '4 4' }).addTo(this.shapes);
    }
    L.marker([lat, lon], { icon: pinIcon, keyboard: false }).addTo(this.shapes);
    if (outline) this.map.fitBounds(L.latLngBounds(outline), { padding: [28, 28], maxZoom: 17 });
    else this.map.setView([lat, lon], 15);
  }

  resize() { this.map.invalidateSize(); }
  destroy() { this.map.remove(); }
}
