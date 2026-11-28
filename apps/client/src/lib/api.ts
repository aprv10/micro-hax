export type Skill = { name: string; proficiency: number; learning: boolean }
export type ProfileInput = {
  name: string
  bio: string
  interests: string
  preferences: string
  discoverable: boolean
  skills: Skill[]
  portfolio: string[]
  slots: number[]
}
export type Profile = ProfileInput & { id: string; onboarded: boolean }
export type Requirement = { name: string; minimum: number; mandatory: boolean }
export type RoleInput = { name: string; capacity: number; skills: Requirement[] }
export type ProjectInput = {
  title: string
  description: string
  domain: string
  team_size: number
  min_overlap: number
  required_slots: number[]
  deadline: string | null
  roles: RoleInput[]
}
export type ProjectRole = RoleInput & { id: string; filled: number; reserved: number }
export type Project = Omit<ProjectInput, 'roles'> & {
  id: string
  owner_id: string
  owner_name: string
  state: 'draft' | 'recruiting' | 'ready' | 'completed'
  member_count: number
  roles: ProjectRole[]
}
export type ProjectDetail = Project & {
  roles_version: number
  members: { profile_id: string; name: string; role_id: string | null }[]
}
export type RoleEdit = RoleInput & { id?: string }
export type Account = { id: string; name: string }

export type SearchFilters = {
  q: string; skill: string; proficiency: number; shared_blocks: number; page: number
  sort: 'relevant' | 'recent' | 'name' | 'availability'
}
export type DiscoveredProject = Project & { shared_blocks: number; qualifying_roles: string[] }
export type DiscoveredPerson = {
  id: string; name: string; bio: string; interests: string; skills: Skill[]; shared_blocks: number
}
export type Recommendations = {
  items: { project: DiscoveredProject; reasons: string[] }[]
  source: 'groq' | 'cache' | 'keywords' | 'profile'
  notice: string
}
export type Application = {
  id: string; project_id: string; project_title: string; owner_name: string
  applicant_id: string; applicant_name: string; role_id: string; role: string; message: string
  state: 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'closed'
  direction: 'sent' | 'received'; created: number
}
export type Draft = { project: ProjectInput; source: 'groq' | 'cache' | 'template'; notice: string }
export type IdeaSummary = { id: string; title: string; updated: number; version: number }
export type IdeaList = { items: IdeaSummary[]; has_more: boolean }
export type IdeaTurn = {
  position: number; message: string | null; feedback: string; source: 'groq' | 'basic'
  matches: { id: string; title: string; open_roles: number; reason: string }[]; draft: Draft | null
}
export type IdeaConversation = IdeaSummary & { turns: IdeaTurn[]; has_older: boolean }
export type TeamPlan = { responsibilities: { person: string; role: string }[]; shared_slots: number[]; milestones: string[] }
export type JoinGrant = { id: string; role_id: string; role: string; created: number; expires: number; state: 'active' | 'revoked' | 'expired' | 'used' }
export type IssuedJoinGrant = JoinGrant & { code: string }
export type JoinDetails = { project_id: string; title: string; description: string; owner_name: string;
  role_id: string; role: string; skills: Requirement[]; expires: number; joined: boolean; blocked: string | null }
export type DeviceUpdate = { id: string; title: string; body: string; path: string; created: number }

export type AssignmentKey = { profile_id: string; role_id: string }
export type MatchInput = { minimum_shared_blocks: number; locked: AssignmentKey[]; excluded: string[] }
export type Assignment = AssignmentKey & {
  name: string; role: string; required: { name: string; minimum: number; proficiency: number }[]
  preferred: string[]; shared_interest: boolean; points: number
}
export type TeamOption = {
  complete: boolean; status: 'optimal' | 'feasible' | 'infeasible' | 'unknown' | 'model_invalid'
  assignments: Assignment[]; shared_slots: number[]; unfilled: { role: string; count: number }[]
  reason: string | null; preference_points: number
}
export type Match = { candidate_count: number; minimum_shared_blocks: number; reserved_count: number; options: TeamOption[] }
export type InviteDraft = AssignmentKey & { message: string }
export type InvitePreview = InviteDraft & { name: string; role: string }
export type Proposal = { id: string; expires: number; invitations: InvitePreview[] }
export type Invitation = InvitePreview & {
  id: string; project_id: string; project_title: string; owner_name: string
  state: 'pending' | 'accepted' | 'declined' | 'cancelled'; created: number
}
export type RecruitmentEntry = {
  id: string; kind: 'application' | 'invitation'; name: string; role: string; message: string
  state: Application['state'] | Invitation['state']; created: number; github_url: string | null
  fit: { level: 1 | 2 | 3 | 4 | 5; reason: string }
}
export type RecruitmentDashboard = { project_title: string; entries: RecruitmentEntry[] }

export const teamRefresh = { refetchInterval: 10_000, refetchOnWindowFocus: 'always' } as const

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

function searchParams(filters: SearchFilters) {
  return new URLSearchParams(Object.entries(filters).map(([key, value]) => [key, String(value)])).toString()
}

async function request<T>(path: string, token?: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(base + path, {
      method,
      cache: path.startsWith('/idea-conversations') ? 'no-store' : 'default',
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Could not reach Formation. Check your connection and try again.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = data?.detail
    const message = Array.isArray(detail) ? detail[0]?.msg : detail
    throw new ApiError(response.status, typeof message === 'string' ? message : 'The request could not be completed.')
  }
  if (data === null) throw new ApiError(502, 'Formation returned an unexpected response.')
  return data
}

export const api = {
  accounts: () => request<{ accounts: Account[] }>('/demo/accounts'),
  demoLogin: (login: { account: string } | { email: string; password: string }) =>
    request<{ access_token: string }>('/demo/login', undefined, 'POST', login),
  profile: (token: string) => request<Profile>('/profile', token),
  updateProfile: (token: string, input: ProfileInput) => request<Profile>('/profile', token, 'PUT', input),
  projects: (token: string, mine = false) => request<Project[]>('/projects?mine=' + mine, token),
  project: (token: string, id: string) => request<ProjectDetail>('/projects/' + encodeURIComponent(id), token),
  createProject: (token: string, input: ProjectInput) => request<ProjectDetail>('/projects', token, 'POST', input),
  discoverProjects: (token: string, filters: SearchFilters) =>
    request<{ items: DiscoveredProject[]; has_more: boolean }>('/discover/projects?' + searchParams(filters), token),
  recommendProjects: (token: string, goal: string) =>
    request<Recommendations>('/discover/recommendations', token, 'POST', goal ? { goal } : {}),
  discoverPeople: (token: string, filters: SearchFilters) =>
    request<{ items: DiscoveredPerson[]; has_more: boolean }>('/discover/people?' + searchParams(filters), token),
  apply: (token: string, id: string, role_id: string, message: string) =>
    request<Application>('/projects/' + encodeURIComponent(id) + '/applications', token, 'POST', { role_id, message }),
  applications: (token: string) => request<Application[]>('/applications', token),
  recruitment: (token: string, id: string) =>
    request<RecruitmentDashboard>('/projects/' + encodeURIComponent(id) + '/recruitment', token),
  respondApplication: (token: string, id: string, decision: 'accept' | 'decline') =>
    request<Application>('/applications/' + encodeURIComponent(id) + '/respond', token, 'POST', { decision }),
  withdrawApplication: (token: string, id: string) =>
    request<Application>('/applications/' + encodeURIComponent(id) + '/withdraw', token, 'POST'),
  draft: (token: string, goal: string) => request<Draft>('/agent/interpret', token, 'POST', { goal }),
  ideas: (token: string, page: number) => request<IdeaList>('/idea-conversations?page=' + page, token),
  idea: (token: string, id: string, before?: number) =>
    request<IdeaConversation>('/idea-conversations/' + encodeURIComponent(id) + (before ? '?before=' + before : ''), token),
  startIdea: (token: string, id: string, message: string) =>
    request<IdeaConversation>('/idea-conversations', token, 'POST', { id, message }),
  continueIdea: (token: string, id: string, request_id: string, version: number, message: string | null) =>
    request<IdeaConversation>('/idea-conversations/' + encodeURIComponent(id) + '/turns', token, 'POST',
      { request_id, version, message }),
  deleteIdea: (token: string, id: string) =>
    request<{ deleted: boolean }>('/idea-conversations/' + encodeURIComponent(id), token, 'DELETE'),
  teamPlan: (token: string, id: string) => request<TeamPlan>('/projects/' + encodeURIComponent(id) + '/plan', token),
  joinGrants: (token: string, project: string) =>
    request<JoinGrant[]>('/projects/' + encodeURIComponent(project) + '/join-tokens', token),
  issueJoinCode: (token: string, project: string, role_id: string, minutes: number) =>
    request<IssuedJoinGrant>('/projects/' + encodeURIComponent(project) + '/join-tokens', token, 'POST', { role_id, minutes }),
  revokeJoinCode: (token: string, project: string, grant: string) =>
    request<JoinGrant>('/projects/' + encodeURIComponent(project) + '/join-tokens/' + encodeURIComponent(grant) + '/revoke', token, 'POST'),
  joinPreview: (token: string, code: string) => request<JoinDetails>('/join/preview', token, 'POST', { code }),
  confirmJoin: (token: string, code: string, project_id: string, role_id: string) =>
    request<JoinDetails>('/join/confirm', token, 'POST', { code, project_id, role_id }),
  updates: (token: string) => request<DeviceUpdate[]>('/notifications', token),
  registerDevice: (token: string, device: string) => request('/devices/register', token, 'POST', { token: device }),
  removeDevice: (token: string, device: string) => request('/devices/remove', token, 'POST', { token: device }),
  updateRoles: (token: string, id: string, input: { version: number; team_size: number; roles: RoleEdit[] }) =>
    request<ProjectDetail>('/projects/' + encodeURIComponent(id) + '/roles', token, 'PUT', input),
  optimize: (token: string, id: string, input: MatchInput) =>
    request<Match>('/projects/' + encodeURIComponent(id) + '/optimize', token, 'POST', input),
  prepareInvitations: (token: string, id: string, invitations: InviteDraft[]) =>
    request<Proposal>('/projects/' + encodeURIComponent(id) + '/proposals', token, 'POST', { invitations }),
  approveInvitations: (token: string, id: string) =>
    request<Invitation[]>('/proposals/' + encodeURIComponent(id) + '/approve', token, 'POST'),
  sentInvitations: (token: string, id: string) =>
    request<Invitation[]>('/projects/' + encodeURIComponent(id) + '/invitations', token),
  inbox: (token: string) => request<Invitation[]>('/inbox', token),
  respondInvitation: (token: string, id: string, decision: 'accept' | 'decline') =>
    request<Invitation>('/invitations/' + encodeURIComponent(id) + '/respond', token, 'POST', { decision }),
  cancelInvitation: (token: string, id: string) =>
    request<Invitation>('/invitations/' + encodeURIComponent(id) + '/cancel', token, 'POST'),
}
