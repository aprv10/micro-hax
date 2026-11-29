import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { Empty, State } from '../components/common'
import { api, teamRefresh } from '../lib/api'
import { notificationPath } from '../platform/push'
import { useOnline } from '../platform/offline'

export function UpdatesInbox({ token }: { token: string }) {
  const online = useOnline()
  const query = useQuery({ queryKey: ['device-updates'], queryFn: () => api.updates(token), enabled: online, ...teamRefresh })
  if (!online && !query.data?.length) return <State>Connect to check your team updates.</State>
  if (query.isPending) return <State>Loading updates…</State>
  const error = query.error && <State error>{query.error.message} {online && <button className="text-button" onClick={() => query.refetch()}>Retry</button>}</State>
  if (!query.data?.length) return error || <Empty icon={<Bell size={20} />}>No team updates yet.</Empty>
  return <section className="inbox-group" aria-label="Team updates">
    {error}
    {query.data.map(item => {
      const path = notificationPath(item.path)
      return <article className="inbox-entry" key={item.id}>
        <div><h2>{item.title}</h2><p className="muted">{new Date(item.created * 1000).toLocaleString()}</p></div>
        <p>{item.body}</p>
        {path && <Link className="button secondary fit" to={path}>View update</Link>}
      </article>
    })}
  </section>
}
