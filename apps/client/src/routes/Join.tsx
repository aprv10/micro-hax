import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QrCode, UserRoundPlus } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { State } from '../components/common'
import { api } from '../lib/api'
import { codeFromHash, joinCode } from '../lib/joinCodes'
import { skillLevel } from '../lib/skillLevels'
import { scanCode, isAndroid } from '../platform/device'

export function Join({ token }: { token: string }) {
  const location = useLocation()
  const fromLink = codeFromHash(location.hash)
  const [input, setInput] = useState(fromLink)
  const [code, setCode] = useState(fromLink)
  const [error, setError] = useState('')
  const client = useQueryClient()
  useEffect(() => {
    setInput(fromLink)
    setCode(fromLink)
    setError('')
  }, [fromLink])
  const preview = useQuery({
    queryKey: ['join-preview', code], queryFn: () => api.joinPreview(token, code),
    enabled: Boolean(code), retry: false, gcTime: 0, networkMode: 'always',
  })
  const join = useMutation({
    networkMode: 'always',
    mutationFn: (entry: { code: string; projectId: string; roleId: string }) =>
      api.confirmJoin(token, entry.code, entry.projectId, entry.roleId),
    onSuccess: item => {
      client.setQueryData(['join-preview', code], item)
      void client.invalidateQueries({ queryKey: ['projects'] })
      void client.invalidateQueries({ queryKey: ['project', item.project_id] })
      void client.invalidateQueries({ queryKey: ['discover'] })
      void client.invalidateQueries({ queryKey: ['applications'] })
    },
  })
  function inspect(raw: string) {
    const parsed = joinCode(raw)
    if (!parsed) {
      setError('Paste a Formation join link or the code from the project lead.')
      return
    }
    setError('')
    join.reset()
    if (code === parsed) void preview.refetch()
    setCode(parsed)
  }
  const scan = useMutation({
    mutationFn: scanCode,
    onSuccess: raw => { setInput(raw); inspect(raw) },
  })
  const item = preview.data
  return <div className="page form-page">
    <header className="page-title"><div><h1>Join with a QR code</h1><p>Review the project and confirm the role before you join.</p></div></header>
    <div className="stack">
      <form className="panel form-section" onSubmit={event => { event.preventDefault(); inspect(input) }}>
        <div className="team-options">
          {isAndroid && <button type="button" className="button secondary" disabled={scan.isPending} onClick={() => scan.mutate()}>
            <QrCode size={17} /> {scan.isPending ? 'Opening scanner…' : 'Scan QR code'}
          </button>}
        </div>
        <label>Join link or code<input required value={input} autoComplete="off" maxLength={380} disabled={join.isPending}
          placeholder="Paste the link or code" onChange={event => {
            setInput(event.target.value)
            setError('')
            if (joinCode(event.target.value) !== code) setCode('')
          }} /></label>
        <button className="button primary fit" disabled={preview.isFetching || join.isPending}>Review project</button>
        {(error || scan.error) && <State error>{error || scan.error?.message}</State>}
      </form>
      {preview.isFetching && !item && <State>Looking up the project…</State>}
      {preview.error && <State error>{preview.error.message}</State>}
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
          <button className="button primary fit" disabled={Boolean(item.blocked) || join.isPending}
            onClick={() => join.mutate({ code, projectId: item.project_id, roleId: item.role_id })}>
            <UserRoundPlus size={16} /> {join.isPending ? 'Joining…' : 'Confirm and join'}
          </button>
        </>}
        {join.error && <State error>{join.error.message}</State>}
      </section>}
    </div>
  </div>
}
