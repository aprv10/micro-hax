import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Inbox as InboxIcon } from 'lucide-react'
import { Avatar, Empty, State } from '../components/common'
import { api, teamRefresh } from '../lib/api'
import type { Application } from '../lib/api'
import { useOnline } from '../platform/offline'

export function ApplicationInbox({ token }: { token: string }) {
  const client = useQueryClient()
  const online = useOnline()
  const listing = useQuery({ queryKey: ['applications'], queryFn: () => api.applications(token), ...teamRefresh })
  const update = useMutation({
    networkMode: 'always',
    mutationFn: ({ id, action }: { id: string; action: 'accept' | 'decline' | 'withdraw' }) =>
      action === 'withdraw' ? api.withdrawApplication(token, id) : api.respondApplication(token, id, action),
    onSuccess: item => {
      client.setQueryData<Application[]>(['applications'], values => values?.map(value => value.id === item.id ? item : value))
      void client.invalidateQueries({ queryKey: ['applications'] })
      void client.invalidateQueries({ queryKey: ['project', item.project_id] })
      void client.invalidateQueries({ queryKey: ['project-recruitment', item.project_id] })
      void client.invalidateQueries({ queryKey: ['projects'] })
      void client.invalidateQueries({ queryKey: ['discover'] })
      void client.invalidateQueries({ queryKey: ['device-updates'] })
    },
  })
  if (listing.isPending) return <State>{online ? 'Loading applications…' : 'Connect to review applications.'}</State>
  const error = listing.error && <State error>{listing.error.message} {online && <button className="text-button" onClick={() => listing.refetch()}>Retry</button>}</State>
  const applications = listing.data ?? []
  if (!applications.length) return error || <Empty icon={<InboxIcon size={20} />}>No applications yet. <Link className="text-button" to="/discover">Find an open role</Link></Empty>
  return <div className="stack inbox-groups">
    {error}
    {!online && <State>Connect to act on applications.</State>}
    {(['received', 'sent'] as const).map(direction => {
      const group = applications.filter(item => item.direction === direction)
      const items = [...group.filter(item => item.state === 'pending'), ...group.filter(item => item.state !== 'pending')]
      if (!items.length) return null
      return <section className="inbox-group" key={direction} aria-label={direction === 'received' ? 'Received applications' : 'Sent applications'}>
        <h2>{direction === 'received' ? 'Received applications' : 'Your applications'}</h2>
        {items.map(item => <article key={item.id} className="inbox-entry" data-pending={item.state === 'pending' || undefined}>
          <div className="composer-heading"><Avatar name={direction === 'received' ? item.applicant_name : item.owner_name} />
            <div><h3>{item.project_title}</h3><p className="muted">{direction === 'received' ? item.applicant_name + ' applied for ' : 'You applied for '}{item.role}.</p></div>
            <span className={'invitation-state ' + item.state}>{item.state}</span>
          </div>
          <p className="invite-message">{item.message}</p>
          <div className="team-options">
            {(direction === 'received' || item.state === 'pending' || item.state === 'accepted') &&
              <Link className="button secondary" to={'/projects/' + item.project_id}
                state={{ from: '/inbox?view=applications' }}>{item.state === 'accepted' ? 'Open team workspace' : 'View project'}</Link>}
            {item.state === 'pending' && direction === 'received' && <>
              <button className="button secondary" disabled={!online || update.isPending}
                onClick={() => update.mutate({ id: item.id, action: 'decline' })}>Decline</button>
              <button className="button primary" disabled={!online || update.isPending}
                onClick={() => update.mutate({ id: item.id, action: 'accept' })}>Accept into team</button>
            </>}
            {item.state === 'pending' && direction === 'sent' &&
              <button className="button secondary" disabled={!online || update.isPending}
                onClick={() => update.mutate({ id: item.id, action: 'withdraw' })}>Withdraw application</button>}
          </div>
          {update.error && update.variables?.id === item.id && <State error>{update.error.message}</State>}
        </article>)}
      </section>
    })}
  </div>
}
