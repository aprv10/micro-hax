import { useId } from 'react'
import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'

export type TabItem = { to: string; label: string; current: boolean }

/** Segmented link tabs with a pill that slides to the active item. */
export function Tabs({ label, items, className = '' }: { label: string; items: TabItem[]; className?: string }) {
  const group = useId()
  const reduce = useReducedMotion()
  return <LayoutGroup id={group}>
    <nav className={'discovery-tabs ' + className} aria-label={label}>
      {items.map(item => <Link key={item.to} to={item.to} aria-current={item.current ? 'page' : undefined}>
        {item.current && <motion.span className="tab-pill" layoutId="tab-pill"
          transition={reduce ? { duration: 0 } : { duration: 0.22, ease: [0.23, 1, 0.32, 1] }} />}
        <span>{item.label}</span>
      </Link>)}
    </nav>
  </LayoutGroup>
}
