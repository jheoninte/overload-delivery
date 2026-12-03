import type { AppState } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';

export interface AppLifecycle {
  addListener(name: 'appStateChange', listener: (state: AppState) => void): Promise<PluginListenerHandle>;
  getState(): Promise<AppState>;
}

/** Native inactivity and page visibility are independent: both must allow rendering. */
export async function installLifecycle(
  onActive: (active: boolean) => void,
  app?: AppLifecycle,
  doc: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'> = document,
  host: Pick<Window, 'addEventListener' | 'removeEventListener'> = window,
): Promise<() => void> {
  let nativeActive = !app, pageHidden = false, revision = 0;
  let previous: boolean | undefined;
  const emit = () => {
    const active = nativeActive && !doc.hidden && !pageHidden;
    if (active !== previous) { previous = active; onActive(active); }
  };
  const pageHide = () => { pageHidden = true; emit(); };
  const pageShow = () => { pageHidden = false; emit(); };
  doc.addEventListener('visibilitychange', emit);
  host.addEventListener('pagehide', pageHide);
  host.addEventListener('pageshow', pageShow);
  emit();
  let handle: PluginListenerHandle | undefined;
  if (app) {
    try {
      handle = await app.addListener('appStateChange', ({ isActive }) => {
        revision++; nativeActive = isActive; emit();
      });
      const readRevision = revision;
      const state = await app.getState();
      // A delayed initial snapshot must not undo a newer interruption event.
      if (revision === readRevision) { nativeActive = state.isActive; emit(); }
    } catch (error) {
      console.warn('Native lifecycle unavailable; game remains paused until app restart.', error);
      nativeActive = false; emit();
    }
  }
  return () => {
    doc.removeEventListener('visibilitychange', emit);
    host.removeEventListener('pagehide', pageHide);
    host.removeEventListener('pageshow', pageShow);
    void handle?.remove();
  };
}
