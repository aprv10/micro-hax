import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable } from '@tanstack/react-table'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ExternalLink, Github } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Avatar, Level, State } from '../components/common'
import { api, ApiError, teamRefresh } from '../lib/api'
import type { RecruitmentEntry } from '../lib/api'
import { useOnline } from '../platform/offline'
import './recruitment.css'

const fitLabels = ['No evidence', 'Limited fit', 'Partial fit', 'Good fit', 'Strong fit']
const states = ['pending', 'accepted', 'declined', 'cancelled', 'withdrawn', 'closed'] as const
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const empty: RecruitmentEntry[] = []
const verbs = { accept: 'Accept', decline: 'Reject', cancel: 'Cancel invitation' } as const
type Decision = { entry: RecruitmentEntry; action: keyof typeof verbs }

function entryStatus(entry: RecruitmentEntry) {
  if (entry.state === 'pending') return entry.kind === 'invitation' ? 'Awaiting reply' : 'Needs review'
  if (entry.state === 'declined' && entry.kind === 'application') return 'Rejected'
  return entry.state
}

export function ProjectRecruitment({ token }: { token: string }) {
  const { id = '' } = useParams()
  const client = useQueryClient()
  const online = useOnline()
  const [selection, setSelection] = useState<Decision | null>(null)
  const [notice, setNotice] = useState('')
  const confirmation = useRef<HTMLDivElement>(null)
  const chosenButton = useRef<HTMLButtonElement>(null)
  const key = ['project-recruitment', id]
  const listing = useQuery({
    queryKey: key, queryFn: () => api.recruitment(token, id),
    retry: false, refetchOnMount: 'always', ...teamRefresh,
  })
  const update = useMutation({
    networkMode: 'always',
    mutationFn: async ({ entry, action }: Decision) => {
      if (action === 'cancel') await api.cancelInvitation(token, entry.id)
      else await api.respondApplication(token, entry.id, action)
    },
    onSuccess: (_, { action }) => {
      setNotice(action === 'accept' ? 'Application accepted.'
        : action === 'decline' ? 'Application rejected.' : 'Invitation cancelled.')
    },
    onSettled: async () => {
      setSelection(null)
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: ['project', id] }),
        client.invalidateQueries({ queryKey: ['project-invitations', id] }),
        client.invalidateQueries({ queryKey: ['applications'] }),
        client.invalidateQueries({ queryKey: ['projects'] }),
        client.invalidateQueries({ queryKey: ['discover'] }),
      ])
    },
  })
  useEffect(() => {
    if (selection) confirmation.current?.focus()
  }, [selection])

  const columns = useMemo<ColumnDef<RecruitmentEntry>[]>(() => [
    { accessorKey: 'name', header: 'Candidate', enableHiding: false, filterFn: 'includesString',
      cell: ({ row: { original: entry } }) => <div className="recruitment-candidate">
        <Avatar name={entry.name} />
        <div><strong>{entry.name}</strong><details><summary>View message</summary><p>{entry.message}</p></details></div>
      </div> },
    { accessorKey: 'role', header: 'Role', filterFn: 'equalsString',
      cell: ({ row }) => <span className="tag recruitment-role">{row.original.role}</span> },
    { accessorKey: 'kind', header: 'Type', filterFn: 'equalsString',
      cell: ({ row }) => <span className="recruitment-capitalize">{row.original.kind}</span> },
    { id: 'fit', accessorFn: entry => entry.fit.level, header: 'Role fit', sortDescFirst: true,
      cell: ({ row: { original: { fit } } }) => <details className="recruitment-fit">
        <summary><span className={'recruitment-fit-label level-' + fit.level}>{fit.level}/5 · {fitLabels[fit.level - 1]}</span><Level value={fit.level} small /></summary>
        <p>{fit.reason}</p>
      </details> },
    { accessorKey: 'github_url', header: 'GitHub', enableSorting: false,
      cell: ({ row: { original: entry } }) => entry.github_url
        ? <a className="recruitment-github" href={entry.github_url} target="_blank" rel="noopener noreferrer"
          aria-label={"Open GitHub for " + entry.name + " in a new tab"}>
          <Github size={15} aria-hidden="true" /> Open <ExternalLink size={12} aria-hidden="true" />
        </a>
        : <span className="muted">No link</span> },
    { accessorKey: 'state', header: 'Status', filterFn: 'equalsString',
      cell: ({ row }) => <span className={'invitation-state ' + row.original.state}>{entryStatus(row.original)}</span> },
    { accessorKey: 'created', header: 'Date',
      cell: ({ row }) => dates.format(row.original.created * 1000) },
    { id: 'actions', header: 'Actions', enableSorting: false, enableHiding: false,
      cell: ({ row: { original: entry } }) => {
        if (entry.state !== 'pending') return <span className="muted">—</span>
        const actions = entry.kind === 'application' ? (['accept', 'decline'] as const) : (['cancel'] as const)
        return <div className="recruitment-actions">{actions.map(action => <button
          key={action} type="button" className={'button ' + (action === 'accept' ? 'primary' : 'secondary')}
          disabled={!online || update.isPending} aria-label={verbs[action] + ' ' + entry.name}
          onClick={event => {
            chosenButton.current = event.currentTarget
            setNotice('')
            setSelection({ entry, action })
            update.reset()
          }}>
          {verbs[action]}
        </button>)}</div>
      } },
  ], [online, update.isPending, update.reset])

  const entries = listing.data?.entries ?? empty
  const roles = useMemo(() => Array.from(new Set(entries.map(entry => entry.role))).sort(), [entries])
  const table = useReactTable({
    data: entries, columns, getRowId: entry => entry.kind + '-' + entry.id,
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 12 } },
  })
  const filter = (name: string) => String(table.getColumn(name)?.getFilterValue() ?? '')
  const setFilter = (name: string, value: string) => table.getColumn(name)?.setFilterValue(value || undefined)
  const visible = table.getRowModel().rows
  const sort = table.getState().sorting[0]

  return <div className="page recruitment-page">
    <Link to={'/projects/' + id} className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Back to project</Link>
    <header className="page-title"><div><h1>Recruitment</h1>
      {listing.data && !listing.error && <p>{listing.data.project_title}</p>}
    </div></header>
    {listing.isPending && <State>Loading applications and invitations…</State>}
    {listing.error && <State error>{listing.error.message} {' '}
      {!(listing.error instanceof ApiError && [403, 404].includes(listing.error.status)) &&
        <button type="button" className="text-button" onClick={() => listing.refetch()}>Retry</button>}</State>}
    {listing.data && !listing.error && <>
      {!online && <State>Connect to the internet to make recruitment decisions.</State>}
      {entries.length === 0 ? <div className="panel"><State>Applications and sent invitations for this project will appear here.</State></div> :
        <section className="panel recruitment-panel" aria-label="Applications and invitations">
          <div className="recruitment-toolbar">
            <label>Candidate<input type="search" name="candidate" autoComplete="off" placeholder="Search by name"
              value={filter('name')} onChange={event => setFilter('name', event.target.value)} /></label>
            <label>Role<select name="role" value={filter('role')} onChange={event => setFilter('role', event.target.value)}>
              <option value="">All roles</option>{roles.map(role => <option key={role}>{role}</option>)}
            </select></label>
            <label>Type<select name="kind" value={filter('kind')} onChange={event => setFilter('kind', event.target.value)}>
              <option value="">All types</option><option value="application">Applications</option><option value="invitation">Invitations</option>
            </select></label>
            <label>Status<select name="state" value={filter('state')} onChange={event => setFilter('state', event.target.value)}>
              <option value="">All statuses</option>
              {states.map(state => <option key={state} value={state}>
                {state === 'declined' ? 'Rejected or declined' : state[0].toUpperCase() + state.slice(1)}
              </option>)}
            </select></label>
            <details className="recruitment-columns"><summary>Columns</summary>
              <div>{table.getAllLeafColumns().filter(column => column.getCanHide()).map(column =>
                <label key={column.id}><input type="checkbox" checked={column.getIsVisible()}
                  onChange={column.getToggleVisibilityHandler()} /> {String(column.columnDef.header)}</label>)}</div>
            </details>
            <label className="recruitment-mobile-sort">Sort by<select name="sort" value={sort ? sort.id + (sort.desc ? '-desc' : '-asc') : ''}
              onChange={event => {
                const [id, direction] = event.target.value.split('-')
                table.setSorting(id ? [{ id, desc: direction === 'desc' }] : [])
              }}>
              <option value="">Needs review first</option><option value="created-desc">Newest first</option>
              <option value="created-asc">Oldest first</option><option value="name-asc">Candidate name</option>
              <option value="fit-desc">Best fit first</option>
              {sort && !['created', 'name', 'fit'].includes(sort.id) && <option value={sort.id + (sort.desc ? '-desc' : '-asc')}>Desktop sort</option>}
              {sort?.id === 'name' && sort.desc && <option value="name-desc">Candidate name (Z to A)</option>}
              {sort?.id === 'fit' && !sort.desc && <option value="fit-asc">Lowest fit first</option>}
            </select></label>
          </div>
          {selection && <div className="recruitment-confirm" ref={confirmation} tabIndex={-1} role="group" aria-label="Confirm decision">
            <div><strong>{verbs[selection.action]} {selection.entry.name}?</strong>
              <p className="muted">{selection.entry.role} · {selection.entry.kind}</p></div>
            <div className="recruitment-actions">
              <button type="button" className="button secondary" disabled={update.isPending} onClick={() => {
                setSelection(null)
                chosenButton.current?.focus()
              }}>Go back</button>
              <button type="button" className="button primary" disabled={!online || update.isPending}
                onClick={() => update.mutate(selection)}>{update.isPending ? 'Saving…' : 'Confirm'}</button>
            </div>
          </div>}
          {notice && <State>{notice}</State>}
          {update.error && <State error>{update.error.message}</State>}
          <div className="recruitment-scroll" role="region" aria-label="Recruitment table" tabIndex={0}>
            <table className="recruitment-table">
              <caption className="visually-hidden">Applications and invitations for {listing.data.project_title}</caption>
              <thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => {
                const sort = header.column.getIsSorted()
                const Icon = sort === 'asc' ? ArrowUp : sort === 'desc' ? ArrowDown : ArrowUpDown
                const label = flexRender(header.column.columnDef.header, header.getContext())
                return <th key={header.id} scope="col" aria-sort={sort ? sort === 'asc' ? 'ascending' : 'descending' : undefined}>
                  {header.column.getCanSort() ? <button type="button" onClick={header.column.getToggleSortingHandler()}>
                    {label}<Icon size={13} aria-hidden="true" />
                  </button> : label}
                </th>
              })}</tr>)}</thead>
              <tbody>{visible.map(row => <tr key={row.id}>{row.getVisibleCells().map(cell =>
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <ul className="recruitment-list" aria-label="Recruitment candidates">
            {visible.map(row => {
              const cells = Object.fromEntries(row.getAllCells().map(cell => [cell.column.id, cell]))
              const render = (id: string) => flexRender(cells[id].column.columnDef.cell, cells[id].getContext())
              const entry = row.original
              return <li key={row.id}>
                <div className="recruitment-list-heading">{render('name')}{render('state')}</div>
                <p className="muted recruitment-capitalize">{entry.kind} · {entry.role} · {dates.format(entry.created * 1000)}</p>
                <div className="recruitment-list-meta">{render('fit')}{entry.github_url && render('github_url')}</div>
                {entry.state === 'pending' && render('actions')}
              </li>
            })}
          </ul>
          {!visible.length && <State>No entries match these filters.
            <button type="button" className="text-button" onClick={() => table.resetColumnFilters()}>Clear filters</button>
          </State>}
          <footer className="recruitment-footer">
            <p className="muted">{table.getFilteredRowModel().rows.length} of {entries.length} entries</p>
            {table.getPageCount() > 1 && <div className="recruitment-actions">
              <button type="button" className="icon-button" aria-label="Previous page"
                disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}><ChevronLeft size={17} aria-hidden="true" /></button>
              <span>Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}</span>
              <button type="button" className="icon-button" aria-label="Next page"
                disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}><ChevronRight size={17} aria-hidden="true" /></button>
            </div>}
          </footer>
        </section>}
    </>}
  </div>
}
