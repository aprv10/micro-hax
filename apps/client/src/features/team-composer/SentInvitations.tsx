import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Avatar, State } from '../../components/common'
import { api, teamRefresh } from '../../lib/api'
import type { Invitation } from '../../lib/api'

function InvitationRow({ invitation, cancel, busy = false }: { invitation: Invitation; cancel?: () => void; busy?: boolean }) {
  return <div className="sent-row">
    <div className="member-row"><Avatar name={invitation.name} /><div><strong>{invitation.name}</strong><span>{invitation.role}</span></div></div>
    <div className="team-options">
      {cancel
        ? <button type="button" className="button secondary" disabled={busy}
          aria-label={'Cancel invitation for ' + invitation.name} onClick={cancel}>Cancel</button>
        : <span className={'invitation-state ' + invitation.state}>{invitation.state}</span>}
    </div>
  </div>
}

export function SentInvitations({ projectId, token }: { projectId: string; token: string }) {
  const client = useQueryClient()
  const history = useQuery({
    queryKey: ['project-invitations', projectId], queryFn: () => api.sentInvitations(token, projectId), ...teamRefresh,
  })
  const cancel = useMutation({
    mutationFn: (id: string) => api.cancelInvitation(token, id),
    networkMode: 'always',
    onSuccess: invitation => {
      client.setQueryData<Invitation[]>(['project-invitations', projectId], items =>
        items?.map(item => item.id === invitation.id ? invitation : item))
      void client.invalidateQueries({ queryKey: ['project', projectId] })
      void client.invalidateQueries({ queryKey: ['project-invitations', projectId] })
      void client.invalidateQueries({ queryKey: ['project-recruitment', projectId] })
      void client.invalidateQueries({ queryKey: ['projects'] })
    },
  })
  const pending = history.data?.filter(invitation => invitation.state === 'pending') ?? []
  const past = history.data?.filter(invitation => invitation.state !== 'pending') ?? []

  return <section className="panel form-section" aria-label="Sent invitations">
    <div><h2>Sent invitations</h2><p className="muted">Awaiting reply</p></div>
    {history.isPending && <State>Loading invitations…</State>}
    {history.error && <State error>{history.error.message}</State>}
    {history.data && !pending.length && <p className="muted">No invitations awaiting a reply.</p>}
    {pending.map(invitation => <InvitationRow key={invitation.id} invitation={invitation}
      busy={cancel.isPending} cancel={() => cancel.mutate(invitation.id)} />)}
    {past.length > 0 && <details className="invitation-history">
      <summary>History ({past.length})</summary>
      {past.map(invitation => <InvitationRow key={invitation.id} invitation={invitation} />)}
    </details>}
    {cancel.isSuccess && <State>Invitation cancelled. The place is available again.</State>}
    {cancel.error && <State error>{cancel.error.message}</State>}
  </section>
}
