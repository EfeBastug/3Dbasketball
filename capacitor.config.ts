import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.basketduello.game',
  appName: 'Basket Düello 3D',
  webDir: 'dist',
  android: {
    backgroundColor: '#132238',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
    },
  },
};

export default config;
