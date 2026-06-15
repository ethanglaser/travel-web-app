import { NavLink } from 'react-router-dom'
import { Map, BookOpen, PenLine, Rss, User } from 'lucide-react'

const tabs = [
  { to: '/', icon: Map, label: 'Home' },
  { to: '/plan', icon: BookOpen, label: 'Plan' },
  { to: '/post', icon: PenLine, label: 'Post' },
  { to: '/feed', icon: Rss, label: 'Feed' },
  { to: '/profile', icon: User, label: 'Profile' },
]

export default function NavBar() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 safe-area-pb">
      <div className="max-w-lg mx-auto flex">
        {tabs.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center gap-1 py-2 px-1 text-xs font-medium transition-colors ${
                isActive ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
