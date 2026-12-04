/** Phone features with browser fallbacks, so the same code runs on Android, iOS and the web. */
import { Capacitor } from '@capacitor/core';
import { AppLauncher } from '@capacitor/app-launcher';
import { Share } from '@capacitor/share';
import { Clipboard } from '@capacitor/clipboard';

export const isNative = () => Capacitor.isNativePlatform();
export const platform = () => Capacitor.getPlatform(); // 'android' | 'ios' | 'web'

export async function openExternal(url: string) {
  if (isNative()) {
    try { await AppLauncher.openUrl({ url }); return; } catch { /* fall through */ }
  }
  window.open(url, '_blank', 'noopener');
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
