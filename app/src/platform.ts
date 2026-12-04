/** Phone features with browser fallbacks, so the same code runs on Android, iOS and the web. */
import { Capacitor } from '@capacitor/core';
import { AppLauncher } from '@capacitor/app-launcher';
import { Share } from '@capacitor/share';
import { Clipboard } from '@capacitor/clipboard';

export const isNative = () => Capacitor.isNativePlatform();
export const platform = () => Capacitor.getPlatform(); // 'android' | 'ios' | 'web'

/** The phone's operating system, also when running as a website. */
export function deviceOs(): 'android' | 'ios' | 'other' {
  const p = platform();
  if (p === 'android' || p === 'ios') return p;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return 'other';
}

export async function openExternal(url: string) {
  if (isNative()) {
    try { await AppLauncher.openUrl({ url }); return; } catch { /* fall through */ }
  }
  if (/^https?:/.test(url)) window.open(url, '_blank', 'noopener');
  else window.location.href = url; // geo: and similar hand off to an installed app
}

/** Returns false when there is no share sheet and the text was copied instead. */
export async function shareText(title: string, text: string): Promise<boolean> {
  if (isNative()) { await Share.share({ title, text, dialogTitle: 'Share location' }); return true; }
  if (navigator.share) {
    try { await navigator.share({ title, text }); return true; } catch { return true; }
  }
  await copyText(text);
  return false;
}

export async function copyText(text: string) {
  if (isNative()) { await Clipboard.write({ string: text }); return; }
  await navigator.clipboard.writeText(text);
}
