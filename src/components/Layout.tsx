import { NavLink, Outlet } from 'react-router'

const LINKS = [
  { to: '/', label: '首页', end: true },
  { to: '/courses', label: '课程', end: false },
  { to: '/library', label: '词表', end: false },
  { to: '/practice', label: '练习', end: false },
  { to: '/handwriting', label: '手写', end: false },
  { to: '/review', label: '复习', end: false },
  { to: '/exam', label: '测验', end: false },
  { to: '/ai', label: 'AI 教师', end: false },
  { to: '/settings', label: '设置', end: false },
]

export function Layout() {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[232px_1fr]">
      <aside className="bg-ink text-paper md:min-h-dvh">
        <div className="flex items-center gap-3 px-4 py-4">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-teal text-sm font-semibold text-white">言</div>
          <div>
            <div className="text-sm font-semibold">日语学习工作台</div>
            <div className="text-[11px] tracking-[0.14em] text-paper/55">WORKBENCH</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:px-3 md:pb-8">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `block shrink-0 rounded-md px-3 py-2 text-sm whitespace-nowrap ${
                  isActive ? 'bg-white/12 text-white' : 'text-paper/70 hover:bg-white/6 hover:text-white'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <Outlet />
      </main>
    </div>
  )
}
