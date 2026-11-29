const format = /^[A-Za-z0-9_-]{43}$/

export function joinCode(value: string) {
  const text = value.trim()
  if (format.test(text)) return text
  try {
    const url = new URL(text)
    const isWebLink = ['http:', 'https:'].includes(url.protocol) && url.pathname.replace(/\/$/, '') === '/join'
    const isAppLink = url.protocol === 'formation:' && url.hostname === 'join'
    if (!isWebLink && !isAppLink) return ''
    const code = new URLSearchParams(url.hash.slice(1)).get('code') ?? url.searchParams.get('code') ?? ''
    return format.test(code) ? code : ''
  } catch {
    return ''
  }
}

export function joinPath(code: string) {
  return '/join#code=' + code
}

export function nativeJoinLink(code: string) {
  return 'formation://join?code=' + code
}

export function shareJoinCode(code: string, native: boolean) {
  const base = import.meta.env.VITE_PUBLIC_APP_URL?.trim().replace(/\/$/, '')
  if (base && /^https?:\/\//.test(base)) return base + joinPath(code)
  return native ? nativeJoinLink(code) : window.location.origin + joinPath(code)
}

export function codeFromHash(hash: string) {
  const code = new URLSearchParams(hash.slice(1)).get('code') ?? ''
  return format.test(code) ? code : ''
}
