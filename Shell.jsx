import { useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, CreditCard, LayoutDashboard, LogOut, Menu, ScanLine, Workflow, X } from "lucide-react";
import { Logo } from "../../components/ui.jsx";
import { useAuth } from "../../lib/auth.jsx";

const items = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/app/agents", label: "Agent lab", icon: ScanLine },
  { to: "/app/workflow", label: "Invoice workflow", icon: Workflow },
  { to: "/app/billing", label: "Plan & billing", icon: CreditCard },
];

function NavList({ onNavigate }) {
  return (
    <nav className="space-y-1">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition-colors ${
              isActive ? "bg-mint/10 text-mint" : "text-white/55 hover:bg-white/5 hover:text-white/85"
            }`
          }
        >
          <item.icon size={16} strokeWidth={1.8} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Shell() {
  const { user, plan, subscription, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <span className="pulse-dot" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  const planName = plan?.name || "Starter";
  const paid = subscription?.plan && subscription.plan !== "free";

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to="/" className="flex items-center px-2 py-1">
        <Logo />
      </Link>

      <div className="mt-7 flex-1">
        <div className="eyebrow px-3">Workspace</div>
        <div className="mt-3">
          <NavList onNavigate={() => setOpen(false)} />
        </div>
      </div>

      <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
        <div className="flex items-center justify-between">
          <span className="eyebrow">Plan</span>
          <span className="chip" style={{ fontSize: 10, padding: "3px 8px" }}>
            {planName}
          </span>
        </div>
        {!paid && (
          <Link to="/app/billing" className="mt-3 flex items-center gap-1 text-[12px] text-mint hover:underline">
            Upgrade for more runs <ArrowUpRight size={12} />
          </Link>
        )}
      </div>

      <div className="mt-4 flex items-center gap-3 border-t border-white/8 pt-4">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint/15 font-mono text-[11px] uppercase text-mint">
          {user.name?.slice(0, 2)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12.5px] text-white/80">{user.name}</div>
          <div className="truncate text-[11px] text-white/30">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={logout}
          aria-label="Sign out"
          className="grid h-8 w-8 place-items-center rounded-lg text-white/35 transition-colors hover:bg-white/5 hover:text-white/80"
        >
          <LogOut size={15} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen">
      <div className="grid-bg opacity-60" />
      <div
        className="aurora"
        style={{ width: 520, height: 520, top: -260, right: -180, background: "#173f52", opacity: 0.3 }}
      />

      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/8 bg-ink/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link to="/">
          <Logo size={30} />
        </Link>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="grid h-9 w-9 place-items-center rounded-full border border-white/12 bg-white/5"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X size={17} /> : <Menu size={17} />}
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed inset-x-0 top-[57px] z-30 border-b border-white/8 bg-ink/95 px-4 py-4 backdrop-blur-xl lg:hidden"
          >
            <NavList onNavigate={() => setOpen(false)} />
            <button
              type="button"
              onClick={logout}
              className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] text-white/50"
            >
              <LogOut size={15} /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 border-r border-white/8 px-4 py-6 lg:block">
          {sidebar}
        </aside>
        <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
