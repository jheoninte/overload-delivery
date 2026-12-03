import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.interest.overloaddelivery',
  appName: 'Overload Delivery',
  webDir: 'dist-ios',
  server: { hostname: 'localhost', iosScheme: 'capacitor' },
  ios: {
    contentInset: 'never',
    backgroundColor: '#243f36',
    preferredContentMode: 'mobile',
    scrollEnabled: false,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
