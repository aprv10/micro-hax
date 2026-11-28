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

export const teamRefresh = { refetchInterval: 10_000, refetchOnWindowFocus: 'always' } as const

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

async function request<T>(path: string, token?: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(base + path, {
      method,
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
  demoLogin: (account: string) => request<{ access_token: string }>('/demo/login', undefined, 'POST', { account }),
  demoOnboarding: () => request<{ access_token: string }>('/demo/onboarding', undefined, 'POST'),
  profile: (token: string) => request<Profile>('/profile', token),
  updateProfile: (token: string, input: ProfileInput) => request<Profile>('/profile', token, 'PUT', input),
  projects: (token: string, mine = false) => request<Project[]>('/projects?mine=' + mine, token),
  project: (token: string, id: string) => request<ProjectDetail>('/projects/' + encodeURIComponent(id), token),
  createProject: (token: string, input: ProjectInput) => request<ProjectDetail>('/projects', token, 'POST', input),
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
