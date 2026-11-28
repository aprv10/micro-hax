import { useEffect, useState } from 'react'
import { Command } from 'cmdk'
import { Compass, FolderOpen, House, Inbox as InboxIcon, LogOut, Moon, Plus, QrCode, Sun, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

type Props = { dark: boolean; toggleTheme: () => void; signOut: () => void; open: boolean; setOpen: (open: boolean) => void }

/** Cmd or Ctrl+K palette. Used many times a day, so it opens without animation. */
export function CommandMenu({ dark, toggleTheme, signOut, open, setOpen }: Props) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(!open)
      }
    }
    addEventListener('keydown', listen)
    return () => removeEventListener('keydown', listen)
  }, [open, setOpen])
  useEffect(() => { if (!open) setSearch('') }, [open])
  const go = (path: string) => () => { setOpen(false); navigate(path) }
  const run = (action: () => void) => () => { setOpen(false); action() }
  return <Command.Dialog open={open} onOpenChange={setOpen} label="Command menu" overlayClassName="command-overlay" contentClassName="command-dialog">
    <Command.Input value={search} onValueChange={setSearch} placeholder="Go to a page or run an action…" />
    <Command.List>
      <Command.Empty>No results.</Command.Empty>
      <Command.Group heading="Go to">
        <Command.Item onSelect={go('/')}><House size={17} aria-hidden="true" /> Home</Command.Item>
        <Command.Item onSelect={go('/discover')}><Compass size={17} aria-hidden="true" /> Discover</Command.Item>
        <Command.Item onSelect={go('/projects')}><FolderOpen size={17} aria-hidden="true" /> My projects</Command.Item>
        <Command.Item onSelect={go('/inbox')}><InboxIcon size={17} aria-hidden="true" /> Inbox</Command.Item>
        <Command.Item onSelect={go('/profile')}><UserRound size={17} aria-hidden="true" /> Profile</Command.Item>
      </Command.Group>
      <Command.Group heading="Actions">
        <Command.Item onSelect={go('/projects/new')}><Plus size={17} aria-hidden="true" /> New project</Command.Item>
        <Command.Item onSelect={go('/join')}><QrCode size={17} aria-hidden="true" /> Join with QR</Command.Item>
        <Command.Item onSelect={run(toggleTheme)}>{dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />} {dark ? 'Switch to light theme' : 'Switch to dark theme'}</Command.Item>
        <Command.Item onSelect={run(signOut)}><LogOut size={17} aria-hidden="true" /> Sign out</Command.Item>
      </Command.Group>
    </Command.List>
    <div className="command-footer"><span><kbd>↵</kbd> Select</span><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>Esc</kbd> Close</span></div>
  </Command.Dialog>
}
