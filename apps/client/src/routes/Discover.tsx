import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Check, Clock3, SearchX, Search, SlidersHorizontal } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Avatar, Capacity, Empty, Level, ProjectIcon, Skeletons, State, openPlaces } from '../components/common'
import { Tabs } from '../components/Tabs'
import { api } from '../lib/api'
import type { DiscoveredPerson, DiscoveredProject, SearchFilters } from '../lib/api'
import { skillLevel, skillLevels } from '../lib/skillLevels'

const sorts = ['relevant', 'recent', 'name', 'availability'] as const

function ProjectResult({ project, from }: { project: DiscoveredProject; from: string }) {
  const open = project.roles.filter(role => role.capacity > role.filled + role.reserved)
  const total = project.roles.reduce((sum, role) => sum + role.capacity, 0)
  const places = openPlaces(project.roles)
  return <Link className="discovery-card" to={'/projects/' + project.id} state={{ from }}>
    <div className="composer-heading"><ProjectIcon domain={project.domain} /><div>
      <h2>{project.title}</h2><p className="muted">{project.domain} · {project.owner_name}</p>
    </div><ArrowRight size={17} aria-hidden="true" /></div>
    <p>{project.description}</p>
    <div className="tag-group">{open.map(role => <span className="tag" key={role.id}>{role.name}</span>)}</div>
    {!!project.qualifying_roles.length && <p className="discovery-match"><Check size={15} aria-hidden="true" />
      <span>You meet the skill requirements for {project.qualifying_roles.join(', ')}.</span></p>}
    <div className="discovery-foot">
      <span className="discovery-meta"><Clock3 size={15} aria-hidden="true" /> {project.shared_blocks * 2} shared hours a week</span>
      {total > 0 && <span className="num">{places} open</span>}
    </div>
    {total > 0 && <Capacity filled={project.roles.reduce((sum, role) => sum + role.filled, 0)}
      reserved={project.roles.reduce((sum, role) => sum + role.reserved, 0)} total={total} />}
  </Link>
}

function PersonResult({ person }: { person: DiscoveredPerson }) {
  const offered = person.skills.filter(skill => !skill.learning)
  const learning = person.skills.filter(skill => skill.learning)
  return <article className="discovery-card">
    <div className="composer-heading"><Avatar name={person.name} /><div><h2>{person.name}</h2>
      {person.interests && <p className="muted">{person.interests}</p>}</div></div>
    {person.bio && <p>{person.bio}</p>}
    {!!offered.length && <div className="tag-group">{offered.map(skill => <span className="tag" key={skill.name}>
      {skill.name} · {skillLevel(skill.proficiency)} <Level value={skill.proficiency} small />
    </span>)}</div>}
    {!!learning.length && <p className="muted">Learning {learning.map(skill => skill.name).join(', ')}</p>}
    <div className="discovery-foot"><span className="discovery-meta"><Clock3 size={15} aria-hidden="true" /> {person.shared_blocks * 2} shared hours a week</span></div>
  </article>
}

function integer(value: string | null, low: number, high: number, fallback: number) {
  const number = Number(value)
  return value && Number.isInteger(number) && number >= low && number <= high ? number : fallback
}

export function Discover({ token }: { token: string }) {
  const [params, setParams] = useSearchParams()
  const origin = useLocation()
  const searchInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) && !target.isContentEditable) {
        event.preventDefault()
        searchInput.current?.focus()
      }
    }
    addEventListener('keydown', focus)
    return () => removeEventListener('keydown', focus)
  }, [])
  const people = params.get('view') === 'people'
  const suggested = params.get('view') === 'for-you'
  const browse = people ? '/discover?view=people' : '/discover'
  const filters: SearchFilters = {
    q: (params.get('q') ?? '').slice(0, 100),
    skill: (params.get('skill') ?? '').slice(0, 80),
    proficiency: integer(params.get('proficiency'), 1, 5, 1),
    shared_blocks: integer(params.get('shared_blocks'), 0, 84, 0),
    sort: sorts.find(sort => sort === params.get('sort')) ?? 'relevant',
    page: integer(params.get('page'), 1, 100, 1),
  }
  const listing = useQuery({
    queryKey: ['discover', people ? 'people' : 'projects', filters],
    queryFn: async () => people
      ? { kind: 'people' as const, ...(await api.discoverPeople(token, filters)) }
      : { kind: 'projects' as const, ...(await api.discoverProjects(token, filters)) },
    enabled: !suggested,
  })
  const recommendations = useQuery({ queryKey: ['discover', 'for-you'], queryFn: () => api.recommendProjects(token, ''), enabled: suggested })
  const activeFilters = [
    filters.skill && filters.skill,
    people && filters.proficiency > 1 && skillLevel(filters.proficiency) + ' or higher',
    filters.shared_blocks > 0 && filters.shared_blocks * 2 + '+ shared hours',
    filters.sort !== 'relevant' && ({ availability: 'Shared time', recent: 'Newest', name: 'Name' }[filters.sort]),
  ].filter((item): item is string => typeof item === 'string' && item.length > 0)
  function move(page: number) {
    const next = new URLSearchParams(params)
    next.set('page', String(page))
    setParams(next)
  }
  return <div className="page stack">
    <header className="page-title"><h1>Discover</h1></header>
    <Tabs label="Discover views" items={[
      { to: '/discover', label: 'Projects', current: !people && !suggested },
      { to: '/discover?view=people', label: 'People', current: people },
      { to: '/discover?view=for-you', label: 'For you', current: suggested },
    ]} />
    {suggested ? <section aria-label="Projects for you">
      {recommendations.isPending && <Skeletons label="Finding projects…" />}
      {recommendations.error && <State error>{recommendations.error.message} <button className="text-button" onClick={() => recommendations.refetch()}>Retry</button></State>}
      {recommendations.data?.items.length === 0 && <Empty icon={<SearchX size={20} />}>No project suggestions yet. <Link className="text-button" to="/profile">Edit your profile</Link></Empty>}
      <div className="discovery-results stagger">{recommendations.data?.items.map(({ project }) => <ProjectResult key={project.id}
        project={project} from={origin.pathname + origin.search} />)}</div>
    </section> : <>
    <form key={origin.search} className="discovery-filters" onSubmit={event => {
      event.preventDefault()
      const input = new FormData(event.currentTarget)
      const next = new URLSearchParams(people ? { view: 'people' } : {})
      for (const [key, value] of input.entries()) {
        const text = String(value).trim()
        if (text) next.set(key, text)
      }
      setParams(next)
    }}>
      <div className="discovery-search">
        <label><span className="visually-hidden">Search {people ? 'people' : 'projects'}</span>
          <Search size={17} aria-hidden="true" />
          <input type="search" name="q" ref={searchInput} autoComplete="off" maxLength={100} defaultValue={filters.q}
            placeholder={people ? 'Search people…' : 'Search projects…'} />
          <kbd aria-hidden="true">/</kbd>
        </label>
        <button className="button primary"><span className="label">Search</span><Search className="icon-only" size={16} aria-hidden="true" /></button>
      </div>
      <details className="discovery-more">
        <summary><SlidersHorizontal size={15} aria-hidden="true" /> Filters{activeFilters.length ? ` (${activeFilters.length})` : ''}</summary>
        <div className="input-grid">
          <label>{people ? 'Skill offered' : 'Skill needed'}<input name="skill" autoComplete="off" maxLength={80} defaultValue={filters.skill} placeholder="For example, React…" /></label>
          <label>Shared hours a week<select name="shared_blocks" defaultValue={filters.shared_blocks}>
            <option value="0">Any availability</option>
            {[1, 2, 3, 4, 5, 6, 8, 10].map(blocks => <option key={blocks} value={blocks}>{blocks * 2} hours or more</option>)}
          </select></label>
          {people && <label>Minimum proficiency<select name="proficiency" defaultValue={filters.proficiency}>
            {skillLevels.map(level => <option key={level.value} value={level.value}>{level.label} or higher</option>)}
          </select></label>}
          <label>Sort by<select name="sort" defaultValue={filters.sort}>
            <option value="relevant">Recommended</option>
            <option value="availability">Shared time</option>
            {!people && <option value="recent">Newest</option>}
            <option value="name">Name</option>
          </select></label>
        </div>
        <button className="button secondary" type="submit">Apply filters</button>
      </details>
      {!!activeFilters.length && <div className="active-filters" aria-label="Active filters">
        {activeFilters.map((filter, index) => <span className="tag" key={index}>{filter}</span>)}
        <Link className="text-button" to={filters.q ? browse + (people ? '&' : '?') + 'q=' + encodeURIComponent(filters.q) : browse}>Clear filters</Link>
      </div>}
    </form>
    {listing.isPending && <Skeletons label={'Finding ' + (people ? 'people' : 'projects') + '…'} />}
    {listing.error && <State error>{listing.error.message} <button className="text-button" onClick={() => listing.refetch()}>Retry</button></State>}
    {listing.data?.items.length === 0 && <Empty icon={<SearchX size={20} />}>{filters.q || activeFilters.length ? <>No {people ? 'people' : 'projects'} match this search. <Link className="text-button"
      to={browse}>Reset search</Link></> : `No ${people ? 'people' : 'open projects'} to show yet.`}</Empty>}
    <div className="discovery-results stagger">
      {listing.data?.kind === 'people' && listing.data.items.map(person => <PersonResult key={person.id} person={person} />)}
      {listing.data?.kind === 'projects' && listing.data.items.map(project => <ProjectResult key={project.id}
        project={project} from={origin.pathname + origin.search} />)}
    </div>
    {(filters.page > 1 || listing.data?.has_more) && <footer className="pager">
      <button className="button secondary" disabled={filters.page <= 1} onClick={() => move(filters.page - 1)}>Previous</button>
      <span className="muted">Page {filters.page}</span>
      <button className="button secondary" disabled={!listing.data?.has_more || filters.page >= 100} onClick={() => move(filters.page + 1)}>Next</button>
    </footer>}</>}
  </div>
}
