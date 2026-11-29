import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QrCode } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { State } from '../components/common'
import { api, teamRefresh } from '../lib/api'
import type { IssuedJoinGrant, ProjectDetail } from '../lib/api'
import { nativeJoinLink, shareJoinCode } from '../lib/joinCodes'
import { isAndroid } from '../platform/device'
import { useOnline } from '../platform/offline'

export function ProjectQR({ project, token }: { project: ProjectDetail; token: string }) {
  const client = useQueryClient()
  const [role, setRole] = useState('')
  const [minutes, setMinutes] = useState(30)
  const [issued, setIssued] = useState<IssuedJoinGrant | null>(null)
  const [copied, setCopied] = useState(false)
  const online = useOnline()
  const roles = project.roles.filter(item => item.filled + item.reserved < item.capacity)
  const selected = roles.some(item => item.id === role) ? role : roles[0]?.id
  const grants = useQuery({ queryKey: ['project-qr', project.id], queryFn: () => api.joinGrants(token, project.id), ...teamRefresh })
  const refresh = () => void client.invalidateQueries({ queryKey: ['project-qr', project.id] })
  const generate = useMutation({
    mutationFn: () => api.issueJoinCode(token, project.id, selected, minutes),
    networkMode: 'always',
    onSuccess: item => { setIssued(item); setCopied(false); refresh() },
  })
  const revoke = useMutation({
    mutationFn: (id: string) => api.revokeJoinCode(token, project.id, id),
    networkMode: 'always',
    onSuccess: item => { if (issued?.id === item.id) setIssued(null); refresh() },
  })
  const current = grants.data?.find(item => item.id === issued?.id)
  const link = issued && (!current || current.state === 'active') && issued.expires * 1000 > Date.now()
    ? shareJoinCode(issued.code, isAndroid) : ''
  const localLink = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\//i.test(link)
  return <section className="panel form-section" aria-label="Team QR codes">
    <div><h2>Team QR codes</h2><p className="muted">Each code can be used by one teammate. A code does not hold a place.</p></div>
    {project.state === 'recruiting' && roles.length > 0 && <form className="form-section application-form" onSubmit={event => {
      event.preventDefault()
      if (online && selected && !generate.isPending) generate.mutate()
    }}>
      <label>Role for QR code<select value={selected} onChange={event => setRole(event.target.value)}>
        {roles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Expires in<select value={minutes} onChange={event => setMinutes(Number(event.target.value))}>
        <option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={60}>1 hour</option>
      </select></label>
      <button className="button secondary fit" disabled={!online || generate.isPending}><QrCode size={16} aria-hidden="true" /> Create join QR</button>
    </form>}
    {!online && <State>Connect to create or revoke join codes.</State>}
    {link && issued && <div className="stack qr-preview">
      <QRCodeSVG value={localLink ? nativeJoinLink(issued.code) : link} size={176} level="M" marginSize={4} title="Formation team join QR code" />
      {localLink && <p className="muted">On another device, scan inside Formation or paste the join code.</p>}
      <details><summary>Show join code</summary><label>Join code<input value={issued.code} readOnly onFocus={event => event.target.select()} /></label></details>
      <label>Join link<input value={link} readOnly onFocus={event => event.target.select()} /></label>
      <button type="button" className="button secondary fit" onClick={() => {
        if (!navigator.clipboard) { toast.error('Select the join link and copy it.'); return }
        void navigator.clipboard.writeText(link).then(() => { setCopied(true); toast.success('Join link copied') })
          .catch(() => { setCopied(false); toast.error('Select the join link and copy it.') })
      }}>{copied ? 'Copied' : 'Copy link'}</button>
    </div>}
    {!!grants.data?.length && <details open={grants.data.some(item => item.state === 'active') || undefined}>
      <summary>Issued codes</summary>
      {grants.data.map(item => <div className="sent-row" key={item.id}>
        <div><strong>{item.role}</strong><p className="muted">{item.state} · {new Date(item.expires * 1000).toLocaleString()}</p></div>
        {item.state === 'active' && <button type="button" className="button secondary" disabled={!online || revoke.isPending}
          onClick={() => revoke.mutate(item.id)}>Revoke</button>}
      </div>)}
    </details>}
    {(generate.error || grants.error || revoke.error) && <State error>{(generate.error ?? grants.error ?? revoke.error)?.message}</State>}
  </section>
}
