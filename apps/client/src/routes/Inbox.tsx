import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Inbox as InboxIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Avatar, State } from '../components/common'
import { api, teamRefresh } from '../lib/api'
import type { Invitation } from '../lib/api'

export function Inbox({ token }: { token: string }) {
  const client = useQueryClient()
  const inbox = useQuery({ queryKey: ['inbox'], queryFn: () => api.inbox(token), ...teamRefresh })
  const respond = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'accept' | 'decline' }) => api.respondInvitation(token, id, decision),
    networkMode: 'always',
    onSuccess: invitation => {
      client.setQueryData<Invitation[]>(['inbox'], items => items?.map(item => item.id === invitation.id ? invitation : item))
      void client.invalidateQueries({ queryKey: ['inbox'] })
      void client.invalidateQueries({ queryKey: ['project', invitation.project_id] })
      void client.invalidateQueries({ queryKey: ['projects'] })
    },
  })
  return <div className="page form-page">
    <header className="page-title"><div><h1>Inbox</h1><p>Review invitations to join projects.</p></div></header>
    {inbox.isPending && <State>Loading your inbox…</State>}
    {inbox.error && <State error>{inbox.error.message} <button className="text-button" onClick={() => inbox.refetch()}>Retry</button></State>}
    {inbox.data?.length === 0 && <div className="panel form-section">
      <span className="summary-icon"><InboxIcon size={19} /></span><h2>No invitations yet</h2>
      <p className="muted">When a project owner invites you, you can respond here.</p>
    </div>}
    <div className="stack">
      {inbox.data?.map(invitation => <article key={invitation.id} className="panel form-section">
        <div className="composer-heading"><Avatar name={invitation.owner_name} /><div>
          <h2>{invitation.project_title}</h2><p className="muted">{invitation.owner_name} invited you as {invitation.role}.</p>
        </div><span className={'invitation-state ' + invitation.state}>{invitation.state}</span></div>
        <p className="invite-message">{invitation.message}</p>
        {invitation.state === 'pending' && <div className="team-options">
          <Link className="button secondary" to={'/projects/' + invitation.project_id}>View project</Link>
          <button className="button secondary" disabled={respond.isPending}
            onClick={() => respond.mutate({ id: invitation.id, decision: 'decline' })}>Decline</button>
          <button className="button primary" disabled={respond.isPending}
            onClick={() => respond.mutate({ id: invitation.id, decision: 'accept' })}>Accept and join</button>
        </div>}
        {invitation.state === 'accepted' && <Link className="button secondary fit" to={'/projects/' + invitation.project_id}>Open team workspace</Link>}
        {respond.error && respond.variables?.id === invitation.id && <State error>{respond.error.message}</State>}
      </article>)}
    </div>
  </div>
}
