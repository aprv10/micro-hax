import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { Inbox as InboxIcon } from 'lucide-react'
import { Avatar, Empty, State } from '../components/common'
import { Tabs } from '../components/Tabs'
import { ApplicationInbox } from '../features/ApplicationInbox'
import { UpdatesInbox } from '../features/UpdatesInbox'
import { api, teamRefresh } from '../lib/api'
import type { Invitation } from '../lib/api'
import { useOnline } from '../platform/offline'

function Invitations({ token }: { token: string }) {
  const client = useQueryClient()
  const online = useOnline()
  const inbox = useQuery({ queryKey: ['inbox'], queryFn: () => api.inbox(token), ...teamRefresh })
  const respond = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'accept' | 'decline' }) => api.respondInvitation(token, id, decision),
    networkMode: 'always',
    onSuccess: invitation => {
      client.setQueryData<Invitation[]>(['inbox'], items => items?.map(item => item.id === invitation.id ? invitation : item))
      void client.invalidateQueries({ queryKey: ['inbox'] })
      void client.invalidateQueries({ queryKey: ['project', invitation.project_id] })
      void client.invalidateQueries({ queryKey: ['projects'] })
      void client.invalidateQueries({ queryKey: ['discover'] })
      void client.invalidateQueries({ queryKey: ['device-updates'] })
    },
  })
  if (inbox.isPending) return <State>{online ? 'Loading invitations…' : 'Connect to review invitations.'}</State>
  const error = inbox.error && <State error>{inbox.error.message} {online && <button className="text-button" onClick={() => inbox.refetch()}>Retry</button>}</State>
  if (!inbox.data?.length) return error || <Empty icon={<InboxIcon size={20} />}>No invitations yet. <Link className="text-button" to="/discover">Find an open role</Link></Empty>
  const sections = [
    { label: 'Needs a reply', items: inbox.data.filter(item => item.state === 'pending') },
    { label: 'Past invitations', items: inbox.data.filter(item => item.state !== 'pending') },
  ]
  return <div className="stack inbox-groups">
    {error}
    {!online && <State>Connect to reply to invitations.</State>}
    {sections.map(({ label, items }) => !!items.length && <section className="inbox-group stagger" aria-label={label} key={label}>
      <h2>{label}</h2>
      {items.map(invitation => <article key={invitation.id} className="inbox-entry" data-pending={invitation.state === 'pending' || undefined}>
        <div className="composer-heading"><Avatar name={invitation.owner_name} /><div>
          <h3>{invitation.project_title}</h3><p className="muted">{invitation.owner_name} · {invitation.role}</p>
        </div><span className={'invitation-state ' + invitation.state}>{invitation.state}</span></div>
        <p className="invite-message">{invitation.message}</p>
        {invitation.state === 'pending' && <div className="team-options">
          <Link className="button secondary" to={'/projects/' + invitation.project_id} state={{ from: '/inbox' }}>View project</Link>
          <button className="button secondary" disabled={!online || respond.isPending}
            onClick={() => respond.mutate({ id: invitation.id, decision: 'decline' })}>Decline</button>
          <button className="button primary" disabled={!online || respond.isPending}
            onClick={() => respond.mutate({ id: invitation.id, decision: 'accept' })}>Accept and join</button>
        </div>}
        {invitation.state === 'accepted' && <Link className="button secondary fit" to={'/projects/' + invitation.project_id}
          state={{ from: '/inbox' }}>Open team workspace</Link>}
        {respond.error && respond.variables?.id === invitation.id && <State error>{respond.error.message}</State>}
      </article>)}
    </section>)}
  </div>
}

export function Inbox({ token }: { token: string }) {
  const [params] = useSearchParams()
  const applications = params.get('view') === 'applications'
  const updates = params.get('view') === 'updates'
  return <div className="page form-page">
    <header className="page-title"><h1>Inbox</h1></header>
    <Tabs className="inbox-tabs" label="Inbox views" items={[
      { to: '/inbox', label: 'Invitations', current: !applications && !updates },
      { to: '/inbox?view=applications', label: 'Applications', current: applications },
      { to: '/inbox?view=updates', label: 'Updates', current: updates },
    ]} />
    {updates ? <UpdatesInbox token={token} /> : applications ? <ApplicationInbox token={token} /> : <Invitations token={token} />}
  </div>
}
