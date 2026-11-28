import { useQuery } from '@tanstack/react-query'
import { State } from '../components/common'
import { api, teamRefresh } from '../lib/api'
import { slotLabel, timezone } from '../lib/weeklySlots'

export function TeamKickoff({ token, project }: { token: string; project: string }) {
  const plan = useQuery({ queryKey: ['team-plan', project], queryFn: () => api.teamPlan(token, project), ...teamRefresh })
  return <section className="panel form-section">
    <div><h2>Kickoff plan</h2><p className="muted">A starting point for the confirmed team.</p></div>
    {plan.isPending && <State>Preparing the kickoff plan…</State>}
    {plan.error && <State error>{plan.error.message}</State>}
    {plan.data && <>
      <div><h3>Who owns what</h3><ul className="kickoff-list">
        {plan.data.responsibilities.map((item, index) => <li key={index}>{item.person} · {item.role}</li>)}
      </ul></div>
      <div><h3>Shared working time</h3>
        {plan.data.shared_slots.length ? <div className="tag-group kickoff-times">
          {plan.data.shared_slots.slice(0, 4).map(slot => <span className="tag" key={slot}>{slotLabel(slot)} ({timezone})</span>)}
        </div> : <p className="muted">No common time is recorded for the team yet.</p>}
      </div>
      <div><h3>First milestones</h3><ol className="kickoff-list">
        {plan.data.milestones.map(item => <li key={item}>{item}</li>)}
      </ol></div>
    </>}
  </section>
}
