import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.formation.team',
  appName: 'Formation',
  webDir: 'dist',
  // ADB forwards this address to the local preview for emulator builds.
  ...(process.env.FORMATION_ANDROID_EMULATOR === '1' && {
    server: { url: 'http://localhost:5173', cleartext: true },
  }),
}

export default config
