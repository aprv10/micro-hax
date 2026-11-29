import { Capacitor, registerPlugin } from '@capacitor/core'

export type DeviceSession = { token: string; key: string; refreshToken?: string }
type Capabilities = { biometrics: boolean; savedSession: boolean; push: boolean }

interface FormationDevicePlugin {
  scanQr(): Promise<{ value: string }>
  dictate(): Promise<{ value: string }>
  theme(options: { dark: boolean }): Promise<void>
  capabilities(): Promise<Capabilities>
  enroll(options: { session: DeviceSession }): Promise<void>
  unlock(): Promise<{ session: DeviceSession }>
  updateSession(options: { session: DeviceSession }): Promise<void>
  forgetSession(): Promise<void>
  readRecord(options: { key: string }): Promise<{ value: string | null }>
  writeRecord(options: { key: string; value: string }): Promise<void>
  removeRecord(options: { key: string }): Promise<void>
}

const device = registerPlugin<FormationDevicePlugin>('FormationDevice')
export const isAndroid = Capacitor.getPlatform() === 'android'
const unavailable = { biometrics: false, savedSession: false, push: false }

export async function deviceCapabilities() {
  return isAndroid ? device.capabilities().catch(() => unavailable) : unavailable
}
export const scanCode = async () => (await device.scanQr()).value
export const dictateIdea = async () => (await device.dictate()).value
export const applyTheme = (dark: boolean) => isAndroid ? device.theme({ dark }) : Promise.resolve()
export const enableBiometrics = (session: DeviceSession) => device.enroll({ session })
export const unlockBiometrics = async () => (await device.unlock()).session
export const syncSession = (session: DeviceSession) => isAndroid ? device.updateSession({ session }) : Promise.resolve()
export const forgetBiometrics = () => isAndroid ? device.forgetSession() : Promise.resolve()

export async function readRecord(key: string) {
  if (isAndroid) return (await device.readRecord({ key })).value ?? null
  return localStorage.getItem(key)
}

export async function writeRecord(key: string, value: string) {
  if (isAndroid) await device.writeRecord({ key, value })
  else localStorage.setItem(key, value)
}

export async function removeRecord(key: string) {
  if (isAndroid) await device.removeRecord({ key })
  else localStorage.removeItem(key)
}
