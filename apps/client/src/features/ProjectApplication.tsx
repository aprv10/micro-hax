import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { State } from '../components/common'
import { api, teamRefresh } from '../lib/api'
import type { ProjectDetail } from '../lib/api'
import { useOnline } from '../platform/offline'

export function ProjectApplication({ token, project }: { token: string; project: ProjectDetail }) {
  const client = useQueryClient()
  const online = useOnline()
  const [role, setRole] = useState('')
  const [message, setMessage] = useState('')
  const openRoles = project.roles.filter(item => item.capacity > item.filled + item.reserved)
  const selectedRole = openRoles.some(item => item.id === role) ? role : openRoles[0]?.id
  const applications = useQuery({ queryKey: ['applications'], queryFn: () => api.applications(token), ...teamRefresh })
  const history = applications.data?.filter(item => item.project_id === project.id && item.direction === 'sent') ?? []
  const pending = history.find(item => item.state === 'pending')
  const previous = history[0]
  const send = useMutation({
    mutationFn: () => api.apply(token, project.id, selectedRole, message),
    networkMode: 'always',
    onSuccess: application => {
      client.setQueryData<Awaited<ReturnType<typeof api.applications>>>(['applications'], current =>
        [application, ...(current ?? []).filter(item => item.id !== application.id)])
      void client.invalidateQueries({ queryKey: ['applications'] })
      setMessage('')
    },
  })
  return <section className="panel form-section" aria-label="Apply for a role">
    <h2>{pending ? 'Your application' : 'Apply for a role'}</h2>
    {!online && <p className="muted">Connect to send an application.</p>}
    {applications.isPending && online && <State>Checking your applications…</State>}
    {pending ? <div className="application-status"><State>Application pending for {pending.role}.</State>
      <Link className="button secondary fit" to="/inbox?view=applications">Track application</Link></div>
      : <>
      {previous && <p className="muted">Last application for {previous.role}: {previous.state}. <Link className="text-button" to="/inbox?view=applications">View applications</Link></p>}
      {openRoles.length > 0 ? <form className="application-form" onSubmit={event => { event.preventDefault(); if (online && !send.isPending) send.mutate() }}>
        <label>Role<select name="role" value={selectedRole}
          onChange={event => setRole(event.target.value)}>
          {openRoles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label>Message to the project lead<textarea required name="message" rows={3} maxLength={1200} value={message}
          placeholder="What would you like to contribute?"
          onChange={event => setMessage(event.target.value)} /></label>
        <button className="button primary fit" disabled={!online || send.isPending || applications.isPending || applications.isError}>
          {send.isPending ? 'Sending…' : 'Send application'}
        </button>
      </form> : <p className="muted">All places are filled or reserved.</p>}</>}
    {send.error && <State error>{send.error.message}</State>}
    {applications.error && <State error>{applications.error.message} <button className="text-button" onClick={() => applications.refetch()}>Retry</button></State>}
  </section>
}
