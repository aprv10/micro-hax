import { useId } from 'react'
import { Link } from 'react-router-dom'
import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { Compass, FolderOpen, House, Inbox as InboxIcon, LogOut, Moon, Search, Sun, UserRound, X } from 'lucide-react'
import { Avatar, Brand } from '../components/common'
import type { Profile as StudentProfile } from '../lib/api'

const links = [
  { path: '/', title: 'Home', icon: House },
  { path: '/discover', title: 'Discover', icon: Compass },
  { path: '/projects', title: 'My Projects', icon: FolderOpen },
  { path: '/inbox', title: 'Inbox', icon: InboxIcon },
  { path: '/profile', title: 'Profile', icon: UserRound },
]

export type NavigationProps = {
  person?: StudentProfile; active: string; dark: boolean; toggleTheme: () => void; signOut: () => void; close?: () => void
  openCommands?: () => void
}

export function Navigation({ person, active, dark, toggleTheme, signOut, close, openCommands }: NavigationProps) {
  const group = useId()
  const reduce = useReducedMotion()
  const apple = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return <LayoutGroup id={group}>
    <div className="sidebar-head">
      <Link to="/" aria-label="Formation home" onClick={close}><Brand /></Link>
      {close && <button className="icon-button" type="button" onClick={close} aria-label="Close menu">
        <X size={20} aria-hidden="true" />
      </button>}
    </div>
    {openCommands && !close && <button type="button" className="command-trigger" onClick={openCommands} aria-label="Open command menu">
      <Search size={15} aria-hidden="true" /><span>Search</span><kbd>{apple ? '⌘' : 'Ctrl'}</kbd><kbd>K</kbd>
    </button>}
    <nav aria-label="Main navigation">
      {links.map(({ path, title, icon: Icon }) => <Link className={'nav-link' + (active === path ? ' active' : '')}
        to={path} key={path} aria-current={active === path ? 'page' : undefined} onClick={close}>
        {active === path && <motion.span className="nav-pill" layoutId="nav-pill"
          transition={reduce ? { duration: 0 } : { duration: 0.22, ease: [0.23, 1, 0.32, 1] }} />}
        <Icon size={18} strokeWidth={1.85} aria-hidden="true" /><span>{title}</span>
      </Link>)}
    </nav>
    <div className="account-card">
      {person && <Link to="/profile" className="account-summary" onClick={close}><Avatar name={person.name} />
        <div><strong>{person.name}</strong></div>
      </Link>}
      <button className="nav-link account-action" type="button" aria-label="Toggle theme" onClick={toggleTheme}>
        {dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />} {dark ? 'Light theme' : 'Dark theme'}
      </button>
      <button className="nav-link account-action" type="button" onClick={() => { close?.(); signOut() }}>
        <LogOut size={17} aria-hidden="true" /> Sign out
      </button>
    </div>
  </LayoutGroup>
}
