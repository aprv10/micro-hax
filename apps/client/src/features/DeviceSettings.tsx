import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Fingerprint } from 'lucide-react'
import { State } from '../components/common'
import { deviceCapabilities, enableBiometrics, forgetBiometrics, isAndroid } from '../platform/device'
import type { DeviceSession } from '../platform/device'
import { useOnline } from '../platform/offline'
import { disablePush, enablePush, savedPush } from '../platform/push'

export function DeviceSettings({ session }: { session: DeviceSession }) {
  const client = useQueryClient()
  const online = useOnline()
  const state = useQuery({
    queryKey: ['device-settings', session.key], enabled: isAndroid,
    queryFn: async () => ({ ...(await deviceCapabilities()), subscribed: Boolean(await savedPush(session)) }),
  })
  const settings = useMutation({
    networkMode: 'always',
    mutationFn: (action: 'enable-biometrics' | 'disable-biometrics' | 'enable-push' | 'disable-push') => {
      if (action === 'enable-biometrics') return enableBiometrics(session)
      if (action === 'disable-biometrics') return forgetBiometrics()
      return action === 'enable-push' ? enablePush(session, true) : disablePush(session)
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ['device-settings', session.key] }),
  })
  if (!isAndroid) return null
  const caps = state.data
  return <details className="panel form-section profile-device-settings">
    <summary>Android settings</summary>
    {(caps?.biometrics || caps?.push) && <div className="team-options">
      {caps?.biometrics && <button type="button" className="button secondary" disabled={settings.isPending}
        onClick={() => settings.mutate(caps.savedSession ? 'disable-biometrics' : 'enable-biometrics')}>
        <Fingerprint size={16} /> {caps.savedSession ? 'Disable biometric unlock' : 'Enable biometric unlock'}
      </button>}
      {caps?.push && <button type="button" className="button secondary" disabled={settings.isPending || !online}
        onClick={() => settings.mutate(caps.subscribed ? 'disable-push' : 'enable-push')}>
        <Bell size={16} /> {caps.subscribed ? 'Turn off push' : 'Turn on push'}
      </button>}
    </div>}
    {caps && !caps.biometrics && <p className="muted">Biometric unlock is available after you enroll a supported fingerprint or face on this device.</p>}
    {caps && !caps.push && <p className="muted">Push needs Firebase setup for this app build. You can see updates in Inbox.</p>}
    {settings.error && <State error>{settings.error.message}</State>}
    {settings.isSuccess && <State>Device settings updated.</State>}
  </details>
}
