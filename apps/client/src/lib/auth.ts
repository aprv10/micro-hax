import { Capacitor } from '@capacitor/core'
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY
export const native = Capacitor.isNativePlatform()
export const demoStorageKey = 'formation.demo.session'
export const hostedAuth = url && key ? createClient(url, key, {
  auth: { persistSession: !native },
}) : null
