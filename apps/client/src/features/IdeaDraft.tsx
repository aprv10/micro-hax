import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, ArrowUp, FileText, History, Mic, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { State } from '../components/common'
import { api, ApiError } from '../lib/api'
import type { IdeaConversation, IdeaTurn } from '../lib/api'
import { dictateIdea, isAndroid } from '../platform/device'
import { useOnline } from '../platform/offline'

export function ideaPath(id: string) {
  return '/?idea=' + encodeURIComponent(id)
}

function requestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

function SavedIdeas({ token, selected, online }: { token: string; selected: string; online: boolean }) {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const ideas = useQuery({ queryKey: ['idea-list', page], queryFn: () => api.ideas(token, page), enabled: online && open })
  useEffect(() => {
    if (page > 1 && ideas.data?.items.length === 0) setPage(previous => previous - 1)
  }, [page, ideas.data])
  return <details className="saved-ideas" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><History size={16} aria-hidden="true" /> Saved ideas</summary>
    {!online && !ideas.data && <State>Connect to open saved ideas.</State>}
    {online && ideas.isPending && <State>Loading saved ideas…</State>}
    {ideas.error && <State error>{ideas.error.message} <button className="text-button" onClick={() => ideas.refetch()}>Retry</button></State>}
    {ideas.data?.items.length === 0 && <State>No saved ideas yet.</State>}
    {!!ideas.data?.items.length && <ul>
      {ideas.data.items.map(idea => <li key={idea.id}>
        <Link aria-current={idea.id === selected ? 'page' : undefined} to={ideaPath(idea.id)}>
          <span>{idea.title}</span><ArrowRight size={15} aria-hidden="true" />
        </Link>
      </li>)}
    </ul>}
    {(page > 1 || ideas.data?.has_more) && <div className="idea-pagination">
      <button className="button secondary" disabled={page === 1 || !online} onClick={() => setPage(page - 1)}>Previous</button>
      <button className="button secondary" disabled={!ideas.data?.has_more || !online} onClick={() => setPage(page + 1)}>Next</button>
    </div>}
  </details>
}

function Reply({ turn, id }: { turn: IdeaTurn; id: string }) {
  const title = turn.draft ? 'Project draft' : turn.summary ? 'Idea summary' : 'Formation'
  return <li className="idea-turn">
    {turn.message && <div className="idea-message"><span>You</span><p>{turn.message}</p></div>}
    <article className="idea-reply" aria-label={title === 'Formation' ? 'Idea feedback' : title}>
      <span className="idea-reply-author">{title}</span>
      <p>{turn.feedback}</p>
      {turn.draft ? <Link className="button secondary fit" to={'/projects/new?idea=' + encodeURIComponent(id) + '&turn=' + turn.position}>
        Edit project draft <ArrowRight size={15} aria-hidden="true" />
      </Link> : turn.summary ? (turn.source === 'basic' && <p className="muted idea-basic">From your original idea and latest note.</p>) : <div className="idea-matches">
        <h2>Related projects</h2>
        {turn.matches.length ? <ul>
          {turn.matches.map(match => <li key={match.id}>
            <Link to={'/projects/' + encodeURIComponent(match.id)} state={{ from: ideaPath(id) }}>
              <div><strong>{match.title}</strong><p>{match.reason}</p></div>
              <span>{match.open_roles} {match.open_roles === 1 ? 'open role' : 'open roles'}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </li>)}
        </ul> : <p className="muted">No open projects match this idea right now.</p>}
        {turn.source === 'basic' && <p className="muted idea-basic">Basic guidance and keyword search.</p>}
      </div>}
    </article>
  </li>
}

type IdeaRequest = { id: string; message: string | null; action?: 'summarize' }

function Conversation({ token, id, online }: { token: string; id: string; online: boolean }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const active = useRef(true)
  const [text, setText] = useState('')
  const [older, setOlder] = useState<IdeaTurn[]>([])
  const [hasOlder, setHasOlder] = useState<boolean>()
  const [attempt, setAttempt] = useState<IdeaRequest>()
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  const query = useQuery({ queryKey: ['idea', id], queryFn: () => api.idea(token, id), enabled: !!id && online, refetchOnMount: 'always' })
  const conversation = query.error instanceof ApiError && query.error.status === 404 ? undefined : query.data
  const turns = [...older.filter(turn => turn.position < (conversation?.turns[0]?.position ?? Infinity)), ...(conversation?.turns ?? [])]
  const previousPage = useMutation({ mutationFn: (before: number) => api.idea(token, id, before), onSuccess: data => {
    setOlder(current => [...data.turns, ...current])
    setHasOlder(data.has_older)
  } })
  const send = useMutation({
    mutationFn: ({ id: submittedId, message, action }: IdeaRequest) => id && conversation
      ? api.continueIdea(token, id, submittedId, conversation.version, message, action)
      : api.startIdea(token, submittedId, message ?? ''),
    networkMode: 'always',
    onSuccess: (data: IdeaConversation, sent) => {
      if (!active.current) return
      if (conversation) {
        const firstNew = data.turns[0]?.position ?? Infinity
        setOlder(current => [...current, ...conversation.turns.filter(turn => turn.position < firstNew)])
        setHasOlder(current => current ?? conversation.has_older)
      }
      client.setQueryData(['idea', data.id], data)
      void client.invalidateQueries({ queryKey: ['idea-list'] })
      if (sent.message !== null) setText(current => current.trim() === sent.message ? '' : current)
      setAttempt(undefined)
      if (!id) navigate(ideaPath(data.id))
    },
    onError: error => {
      if (active.current && id && error instanceof ApiError && error.status === 409) void query.refetch()
    },
  })
  const remove = useMutation({ mutationFn: () => api.deleteIdea(token, id), onSuccess: () => {
    if (!active.current) return
    dialog.current?.close()
    client.removeQueries({ queryKey: ['idea', id] })
    client.removeQueries({ queryKey: ['idea-edit', id] })
    void client.invalidateQueries({ queryKey: ['idea-list'] })
    navigate('/', { replace: true })
  } })
  const voice = useMutation({ mutationFn: dictateIdea, networkMode: 'always', onSuccess: words => {
    setText(current => (current + (current ? ' ' : '') + words).slice(0, 1400))
  } })
  const ready = online && (!id || !!conversation) && !send.isPending && !voice.isPending && !remove.isPending
  const feedbackError = send.error instanceof ApiError && send.error.status === 409 && id
    ? 'This idea changed. Try again after the conversation reloads.' : send.error?.message

  function submit(message: string | null, action?: 'summarize') {
    if (!ready || (message !== null && message.length < 2)) return
    const next = attempt?.message === message && attempt.action === action ? attempt : { id: requestId(), message, action }
    setAttempt(next)
    send.mutate(next)
  }

  return <section className="idea-conversation" data-active={!!id || undefined} aria-labelledby="idea-heading">
    <div className="idea-toolbar">
      <SavedIdeas token={token} selected={id} online={online} />
      {id && <div className="idea-toolbar-actions">
        <Link className="button secondary" to="/"><Plus size={16} aria-hidden="true" /> New idea</Link>
        {conversation && <button className="icon-button" aria-label="Delete idea" title="Delete idea" disabled={!ready}
          onClick={() => { remove.reset(); dialog.current?.showModal() }}><Trash2 size={17} aria-hidden="true" /></button>}
      </div>}
    </div>
    <header className="idea-heading">
      <h1 id="idea-heading">{id ? conversation?.title ?? 'Project idea' : 'What are you building?'}</h1>
      {!id && <p>Talk through an idea and find projects you could join.</p>}
    </header>
    {!online && <State>Connect to send messages or open saved ideas.</State>}
    {id && online && query.isPending && <State>Opening idea…</State>}
    {id && query.error && <State error>{query.error.message} <button className="text-button" onClick={() => query.refetch()}>Retry</button></State>}
    {(hasOlder ?? conversation?.has_older) && !!turns.length && <button className="button secondary fit"
      disabled={!online || previousPage.isPending} onClick={() => previousPage.mutate(turns[0].position)}>
      {previousPage.isPending ? 'Loading…' : 'Earlier messages'}
    </button>}
    {previousPage.error && <State error>{previousPage.error.message}</State>}
    {!!turns.length && <ol className="idea-turns" aria-label="Idea conversation">
      {turns.map(turn => <Reply key={turn.position} turn={turn} id={id} />)}
    </ol>}
    {(!id || conversation) && <form className="idea-form" onSubmit={event => { event.preventDefault(); submit(text.trim()) }}>
      <div className="idea-input" aria-busy={send.isPending}>
        <label className="visually-hidden" htmlFor="project-idea">{id ? 'Message about your idea' : 'Describe your project idea'}</label>
        <textarea id="project-idea" name="idea" maxLength={1400} rows={id ? 2 : 3} value={text} readOnly={!id && send.isPending}
          placeholder={id ? 'Ask a follow-up question…' : 'For example, a campus food-sharing app…'}
          onChange={event => { setText(event.target.value); if (!send.isPending) send.reset() }}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
              event.preventDefault()
              submit(text.trim())
            }
          }} />
        <div className="idea-controls">
          {isAndroid && <button className="icon-button" type="button" aria-label="Dictate idea"
            disabled={voice.isPending || send.isPending} onClick={() => voice.mutate()}><Mic size={18} aria-hidden="true" /></button>}
          <button className="button primary" disabled={!ready || text.trim().length < 2}>
            Send <ArrowUp size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {conversation && <div className="idea-form-footer">
        <button className="button secondary" type="button" disabled={!ready} onClick={() => submit(null, 'summarize')}>
          Summarize idea
        </button>
        <button className="button secondary" type="button" disabled={!ready} onClick={() => submit(null)}>
          <FileText size={16} aria-hidden="true" /> Draft a project
        </button>
      </div>}
      <span className="visually-hidden" role="status">{!send.isPending && turns.length ? 'Idea conversation updated.' : ''}</span>
      {send.isPending && <State>{send.variables.action ? 'Summarizing your idea…' : send.variables.message === null ? 'Preparing your draft…' : 'Thinking through your idea…'}</State>}
      {voice.isPending && <State>Opening voice input…</State>}
      {voice.error && <State error>{voice.error.message}</State>}
      {feedbackError && <State error>{feedbackError}</State>}
    </form>}
    <dialog className="confirm-dialog" ref={dialog} aria-labelledby="delete-idea-title"
      onCancel={event => { if (remove.isPending) event.preventDefault() }}>
      <h2 id="delete-idea-title">Delete this idea?</h2>
      <p>Its conversation and generated drafts will be removed from your account.</p>
      {remove.error && <State error>{remove.error.message}</State>}
      <div className="form-actions">
        <button className="button secondary" disabled={remove.isPending} onClick={() => dialog.current?.close()}>Keep idea</button>
        <button className="button danger-button" disabled={remove.isPending || !online} onClick={() => remove.mutate()}>
          {remove.isPending ? 'Deleting…' : 'Delete idea'}
        </button>
      </div>
    </dialog>
  </section>
}

export function IdeaDraft({ token }: { token: string }) {
  const [params] = useSearchParams()
  const online = useOnline()
  const id = params.get('idea') ?? ''
  return <Conversation key={id} token={token} id={id} online={online} />
}
