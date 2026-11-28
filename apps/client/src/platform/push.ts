import { PushNotifications } from '@capacitor/push-notifications'
import { api } from '../lib/api'
import { deviceCapabilities, isAndroid, readRecord, removeRecord, writeRecord } from './device'
import type { DeviceSession } from './device'

const key = (session: DeviceSession) => 'formation.push.' + session.key
let pendingRegistration: Promise<string> | undefined

export function notificationPath(value: unknown) {
  if (typeof value !== 'string') return ''
  if (/^\/inbox(?:\?view=(?:applications|updates))?$/.test(value)) return value
  return /^\/projects\/[a-zA-Z0-9_-]{1,80}$/.test(value) ? value : ''
}

export async function savedPush(session: DeviceSession) {
  return isAndroid ? readRecord(key(session)).catch(() => null) : null
}

async function nativeToken() {
  if (pendingRegistration) return pendingRegistration
  pendingRegistration = (async () => {
    let resolveToken: (value: string) => void = () => {}
    let rejectToken: (error: Error) => void = () => {}
    const result = new Promise<string>((resolve, reject) => { resolveToken = resolve; rejectToken = reject })
    const success = await PushNotifications.addListener('registration', token => resolveToken(token.value))
    const failure = await PushNotifications.addListener('registrationError', () => rejectToken(new Error('Push registration failed.')))
    const timer = setTimeout(() => rejectToken(new Error('Push registration took too long. Try again.')), 10_000)
    try {
      const [token] = await Promise.all([result, PushNotifications.register()])
      return token
    } finally {
      clearTimeout(timer)
      await Promise.allSettled([success.remove(), failure.remove()])
    }
  })().finally(() => { pendingRegistration = undefined })
  return pendingRegistration
}

export async function enablePush(session: DeviceSession, ask: boolean) {
  if (!(await deviceCapabilities()).push) throw new Error('Push needs Firebase setup on this app build.')
  const previous = await savedPush(session)
  if (!ask && !previous) return
  let status = await PushNotifications.checkPermissions()
  if (ask && status.receive !== 'granted') status = await PushNotifications.requestPermissions()
  if (status.receive !== 'granted') throw new Error('Notifications are disabled on this device.')
  const token = await nativeToken()
  await api.registerDevice(session.token, token)
  if (previous && previous !== token) await api.removeDevice(session.token, previous).catch(() => {})
  await writeRecord(key(session), token)
}

export async function disablePush(session: DeviceSession) {
  const old = await savedPush(session)
  if (!old) return
  await Promise.allSettled([api.removeDevice(session.token, old), PushNotifications.unregister()])
  await removeRecord(key(session)).catch(() => {})
}
