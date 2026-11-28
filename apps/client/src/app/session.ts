import { hostedAuth, hostedStorageKey, native } from '../lib/auth'
import type { DeviceSession } from '../platform/device'

export type Session = DeviceSession

export function browserSession(): Session | null {
  if (native || navigator.onLine || !hostedAuth) return null
  try {
    const saved = JSON.parse(localStorage.getItem(hostedStorageKey) || 'null')
    if (typeof saved?.access_token === 'string' && typeof saved?.user?.id === 'string') {
      return { token: saved.access_token, key: saved.user.id, refreshToken: saved.refresh_token }
    }
  } catch {
    // The regular sign-in form remains available.
  }
  return null
}

export function isOnboardingPath(path: string) {
  return path === '/onboarding' || path.startsWith('/onboarding/')
}
