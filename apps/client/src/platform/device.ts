import { Capacitor, registerPlugin } from '@capacitor/core'
import type { Profile } from '../lib/api'

export type DeviceSession = { token: string; key: string; demo: boolean; refreshToken?: string }
type Capabilities = { biometrics: boolean; savedSession: boolean; push: boolean }
type NativeProfileResult = { changed: false } | { changed: true; name: string; bio: string; interests: string }

interface FormationDevicePlugin {
  scanQr(): Promise<{ value: string }>
  dictate(): Promise<{ value: string }>
  theme(options: { dark: boolean }): Promise<void>
  profile(options: { profile: { name: string; bio: string; interests: string; summary: string }; readOnly: boolean }): Promise<NativeProfileResult>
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

export function openNativeProfile(profile: Profile, readOnly: boolean) {
  const offered = profile.skills.filter(skill => !skill.learning).map(skill => skill.name).join(', ')
  const learning = profile.skills.filter(skill => skill.learning).map(skill => skill.name).join(', ')
  const summary = [
    offered && 'Skills offered · ' + offered,
    learning && 'Learning · ' + learning,
    profile.slots.length * 2 + ' hours available per week',
  ].filter(Boolean).join('\n')
  return device.profile({ profile: { name: profile.name, bio: profile.bio, interests: profile.interests, summary }, readOnly })
}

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
