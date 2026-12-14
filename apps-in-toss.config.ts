import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'saju-coupax',
  brand: {
    primaryColor: '#0A1931',
  },
  permissions: [
    { name: 'clipboard', access: 'write' },
    { name: 'microphone', access: 'access' },
  ],
  navigationBar: {
    withBackButton: true,
    withHomeButton: false,
  },
  webBundleDir: 'out/web',
});
