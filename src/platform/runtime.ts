import { Capacitor } from '@capacitor/core';

/** Build flag also protects local previews of the packaged iOS assets. */
export const nativeApp = Capacitor.isNativePlatform();
export const nativeBuild = import.meta.env?.VITE_APP_TARGET === 'ios' || nativeApp;
