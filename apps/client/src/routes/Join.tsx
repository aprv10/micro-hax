import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QrCode, UserRoundPlus } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { State } from '../components/common'
import { api, ApiError } from '../lib/api'
import { codeFromHash, joinCode } from '../lib/joinCodes'
import { skillLevel } from '../lib/skillLevels'
import { scanCode, isAndroid } from '../platform/device'
import { useOnline } from '../platform/offline'

export function Join({ token }: { token: string }) {
  const location = useLocation()
  const fromLink = codeFromHash(location.hash)
  const [input, setInput] = useState(fromLink)
  const [code, setCode] = useState(fromLink)
  const [error, setError] = useState('')
  const client = useQueryClient()
  const online = useOnline()
  useEffect(() => {
    setInput(fromLink)
    setCode(fromLink)
    setError('')
  }, [fromLink])
  const preview = useQuery({
    queryKey: ['join-preview', code], queryFn: () => api.joinPreview(token, code),
    enabled: Boolean(code) && online, retry: false, gcTime: 0,
  })
  const join = useMutation({
    networkMode: 'always',
    mutationFn: (entry: { code: string; projectId: string; roleId: string }) =>
      api.confirmJoin(token, entry.code, entry.projectId, entry.roleId),
    onSuccess: (item, { code: joinedCode }) => {
      client.setQueryData(['join-preview', joinedCode], item)
      void client.invalidateQueries({ queryKey: ['projects'] })
      void client.invalidateQueries({ queryKey: ['project', item.project_id] })
      void client.invalidateQueries({ queryKey: ['discover'] })
      void client.invalidateQueries({ queryKey: ['applications'] })
      void client.invalidateQueries({ queryKey: ['device-updates'] })
    },
    onError: error => {
      if (error instanceof ApiError && [409, 410].includes(error.status)) void preview.refetch()
    },
  })
  function inspect(raw: string) {
    const parsed = joinCode(raw)
    if (!parsed) {
      setCode('')
      setError('Paste a Formation join link or the code from the project lead.')
      return
    }
    setError('')
    join.reset()
    if (code === parsed && online) void preview.refetch()
    setCode(parsed)
  }
  const scan = useMutation({
    mutationFn: scanCode,
    onSuccess: raw => { setInput(raw); inspect(raw) },
  })
  const item = preview.isError ? undefined : preview.data
  return <div className="page form-page">
    <header className="page-title"><div><h1>Join with a QR code</h1><p>Review the project and confirm the role before you join.</p></div></header>
    <div className="stack">
      <form className="panel form-section" onSubmit={event => { event.preventDefault(); inspect(input) }}>
        {isAndroid && <button type="button" className="button secondary fit" disabled={!online || scan.isPending || join.isPending} onClick={() => scan.mutate()}>
          <QrCode size={17} aria-hidden="true" /> {scan.isPending ? 'Opening scanner…' : 'Scan QR code'}
        </button>}
        <label>Join link or code<input name="join-code" required value={input} autoComplete="off" spellCheck={false} maxLength={380} disabled={join.isPending}
          placeholder="Paste the link or code" onChange={event => {
            setInput(event.target.value)
            setError('')
            if (joinCode(event.target.value) !== code) setCode('')
          }} /></label>
        <button className="button primary fit" disabled={!online || preview.isFetching || join.isPending}>Review project</button>
        {(error || scan.error) && <State error>{error || scan.error?.message}</State>}
      </form>
      {!online && <State>Connect to review a code or join a team.</State>}
      {preview.isFetching && !item && <State>Looking up the project…</State>}
      {preview.error && <State error>{preview.error.message} {online && !(preview.error instanceof ApiError && [404, 410].includes(preview.error.status)) &&
        <button className="text-button" onClick={() => preview.refetch()}>Try again</button>}</State>}
      {item && <section className="panel form-section" aria-label="Join review">
        <div><h2>{item.title}</h2><p className="muted">Led by {item.owner_name} · {item.role}</p></div>
        <p className="project-description">{item.description}</p>
        {item.skills.length > 0 && <div className="tag-group">{item.skills.map(skill => <span className="tag" key={skill.name}>
          {skill.name} · {skillLevel(skill.minimum)}{skill.mandatory ? ' required' : ' preferred'}
        </span>)}</div>}
        {item.blocked && <State error>{item.blocked}</State>}
        {item.joined ? <><State>You joined the team.</State><Link className="button primary fit" to={'/projects/' + item.project_id}>
          Open team workspace
        </Link></> : <>
          <p className="muted">Code expires {new Date(item.expires * 1000).toLocaleString()}.</p>
          <button className="button primary fit" disabled={!online || Boolean(item.blocked) || join.isPending || preview.isFetching}
            onClick={() => join.mutate({ code, projectId: item.project_id, roleId: item.role_id })}>
            <UserRoundPlus size={16} aria-hidden="true" /> {join.isPending ? 'Joining…' : 'Confirm and join'}
          </button>
        </>}
      </section>}
      {join.error && <State error>{join.error.message}</State>}
    </div>
  </div>
}
