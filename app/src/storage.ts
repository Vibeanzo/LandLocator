/** Favourites, history and settings, kept on the device. */
import { Preferences } from '@capacitor/preferences';

export interface Place {
  id: string;
  lld: string;
  kind: 'lsd' | 'quarter' | 'section';
  lat: number;
  lon: number;
  accuracyText: string;
  approximate: boolean;
  name?: string;
  note?: string;
  at: number;
}

export type ThemeId = 'plat' | 'night' | 'hivis' | 'prairie';
export type MapStyle = 'satellite' | 'street';
export interface Settings { theme: ThemeId; map: MapStyle }

const HISTORY_MAX = 50;

async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const { value } = await Preferences.get({ key });
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}
const write = (key: string, v: unknown) => Preferences.set({ key, value: JSON.stringify(v) });

export class Store {
  favourites: Place[] = [];
  history: Place[] = [];
  settings: Settings = { theme: 'plat', map: 'satellite' };

  async load() {
    [this.favourites, this.history, this.settings] = await Promise.all([
      read<Place[]>('favourites', []),
      read<Place[]>('history', []),
      read<Settings>('settings', this.settings),
    ]);
  }

  addHistory(p: Place) {
    this.history = [p, ...this.history.filter((h) => h.lld !== p.lld)].slice(0, HISTORY_MAX);
    return write('history', this.history);
  }
  clearHistory() { this.history = []; return write('history', this.history); }

  favouriteFor(lld: string) { return this.favourites.find((f) => f.lld === lld); }
  saveFavourite(p: Place) {
    const i = this.favourites.findIndex((f) => f.id === p.id);
    if (i >= 0) this.favourites[i] = p; else this.favourites = [p, ...this.favourites];
    return write('favourites', this.favourites);
  }
  removeFavourite(id: string) {
    this.favourites = this.favourites.filter((f) => f.id !== id);
    return write('favourites', this.favourites);
  }

  saveSettings(s: Partial<Settings>) {
    this.settings = { ...this.settings, ...s };
    return write('settings', this.settings);
  }
}
