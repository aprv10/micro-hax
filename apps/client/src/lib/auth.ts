import { Capacitor } from '@capacitor/core'
import { createClient } from '@supabase/supabase-js'
import { codeFromHash, joinPath } from './joinCodes'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY
export const native = Capacitor.isNativePlatform()
export const demoStorageKey = 'formation.demo.session'
export const hostedStorageKey = 'formation.hosted.session'
export const authCallbackPath = '/auth/callback'
const returnKey = 'formation.auth.join'
const publicAppUrl = import.meta.env.VITE_PUBLIC_APP_URL?.trim().replace(/\/$/, '')

export function authRedirectUrl() {
  if (native) return publicAppUrl ? publicAppUrl + authCallbackPath : undefined
  if (window.location.pathname !== authCallbackPath) {
    const code = window.location.pathname === '/join' ? codeFromHash(window.location.hash) : ''
    if (code) sessionStorage.setItem(returnKey, code)
    else sessionStorage.removeItem(returnKey)
  }
  return window.location.origin + authCallbackPath
}

export function takeAuthReturnPath() {
  const code = sessionStorage.getItem(returnKey)
  sessionStorage.removeItem(returnKey)
  return code && /^[A-Za-z0-9_-]{43}$/.test(code) ? joinPath(code) : '/'
}

function readCallbackError() {
  if (native || window.location.pathname !== authCallbackPath) return ''
  const url = new URL(window.location.href)
  const hash = new URLSearchParams(url.hash.slice(1))
  const error = url.searchParams.get('error_code') || hash.get('error_code') ||
    url.searchParams.get('error') || hash.get('error')
  if (!error) return ''
  if (error === 'otp_expired') return 'This email link has expired. Ask for a new link by signing up again.'
  if (error === 'access_denied') return 'Sign-in was cancelled or declined. You can try again.'
  return 'We couldn’t finish signing you in. Please try again.'
}

export const authCallbackError = readCallbackError()
export const hostedAuth = url && key ? createClient(url, key, {
  auth: { persistSession: !native, storageKey: hostedStorageKey, flowType: native ? 'implicit' : 'pkce' },
}) : null
