import { useMutation } from '@tanstack/react-query'
import { authRedirectUrl, hostedAuth, native } from '../../lib/auth'
import googleLogo from '../google-g.png'
import { State } from '../common'

export function GoogleButton({ signup, disabled = false, onStart }: { signup: boolean; disabled?: boolean; onStart?: () => void }) {
  const google = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      if (!hostedAuth) return
      const { data, error } = await hostedAuth.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: authRedirectUrl(), skipBrowserRedirect: true },
      })
      if (error) throw error
      if (!data.url) throw new Error('Google sign-in is unavailable. Try again or use email.')
      window.location.assign(data.url)
    },
  })
  if (native) return null
  return <>
    <button type="button" className="button access-google" disabled={!hostedAuth || disabled || google.isPending}
      onClick={() => { onStart?.(); google.mutate() }}>
      <img src={googleLogo} alt="" width="18" height="18" />
      {google.isPending ? 'Opening Google…' : signup ? 'Sign up with Google' : 'Sign in with Google'}
    </button>
    {google.error && <State error>{google.error.message}</State>}
  </>
}
