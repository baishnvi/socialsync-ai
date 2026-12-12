"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ChevronRight,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Logo, Avatar, AiBadge } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useApi } from "@/lib/client";
import type { PostListResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

const NAV = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    description: "Overview & activity",
  },
  {
    href: "/studio",
    label: "AI Studio",
    icon: Sparkles,
    description: "Generate content",
  },
  {
    href: "/posts",
    label: "Posts",
    icon: Layers,
    description: "Content library",
  },
  {
    href: "/approvals",
    label: "Approvals",
    icon: ShieldCheck,
    description: "Review queue",
    badge: true,
  },
  {
    href: "/jobs",
    label: "Job monitor",
    icon: Activity,
    description: "Queue & retries",
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    description: "Brand & integrations",
  },
];

const TITLES: Record<string, string> = {
  dashboard: "Dashboard",
  studio: "AI Studio",
  posts: "Posts",
  approvals: "Approvals",
  jobs: "Job monitor",
  settings: "Settings",
};

export function AppShell({
  user,
  workspaceName,
  aiMode,
  aiLive,
  children,
}: {
  user: { name: string; email: string; role: string; avatarColor: string };
  workspaceName: string;
  aiMode: string;
  aiLive: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const { data: approvalData } = useApi<PostListResponse>(
    "/api/posts?status=PENDING_APPROVAL&pageSize=5",
    { refreshInterval: 20_000 },
  );
  const approvalCount = approvalData?.counts?.PENDING_APPROVAL ?? 0;

  const segment = pathname.split("/")[1] ?? "dashboard";

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-5 pt-6">
        <Logo href="/dashboard" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mx-4 mb-5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500/25 to-cyan-400/15 text-[11px] font-semibold text-violet-200 ring-1 ring-white/10">
            {workspaceName
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => word[0])
              .join("")}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-medium text-zinc-200">
              {workspaceName}
            </p>
            <p className="text-[10.5px] text-zinc-500">Workspace · Pro trial</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        <p className="px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
          Workspace
        </p>
        {NAV.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition-all duration-200",
                active
                  ? "bg-gradient-to-r from-violet-500/[0.16] to-transparent text-white"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="sidebar-active"
                  className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-gradient-to-b from-violet-400 to-fuchsia-400"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              ) : null}
              <span
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-lg border transition",
                  active
                    ? "border-violet-400/20 bg-violet-400/10 text-violet-300"
                    : "border-transparent text-zinc-500 group-hover:text-zinc-300",
                )}
              >
                <Icon className="h-[15px] w-[15px]" />
              </span>
              <span className="flex-1 font-medium">{item.label}</span>
              {item.badge && approvalCount > 0 ? (
                <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  {approvalCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="px-4 pb-4 pt-3">
        <div className="relative overflow-hidden rounded-xl border border-violet-400/15 bg-gradient-to-br from-violet-500/[0.14] via-fuchsia-500/[0.06] to-transparent p-3.5">
          <div className="absolute -right-6 -top-6 h-16 w-16 rounded-full bg-violet-500/20 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-violet-200">
              <Zap className="h-3 w-3" />
              Approval-first publishing
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
              Nothing goes live without a human review. Every action is logged.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Avatar
            name={user.name}
            color={user.avatarColor}
            size={32}
            ring
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-zinc-200">
              {user.name}
            </p>
            <p className="truncate text-[10.5px] text-zinc-500">
              {user.role.toLowerCase()} · {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="focus-ring rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-rose-300"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r border-white/[0.06] bg-[#08080f]/80 backdrop-blur-xl lg:flex">
        {navContent}
      </aside>

      <AnimatePresence>
        {mobileOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-[280px] border-r border-white/10 bg-[#08080f] lg:hidden"
            >
              {navContent}
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#06060b]/75 backdrop-blur-xl">
          <div className="flex h-15 items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-white/10 p-2 text-zinc-300 hover:bg-white/5 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="hidden items-center gap-1.5 text-[11.5px] text-zinc-500 sm:flex">
                <span className="text-zinc-400">Workspace</span>
                <ChevronRight className="h-3 w-3" />
                <span className="font-medium text-zinc-200">
                  {TITLES[segment] ?? "Dashboard"}
                </span>
              </div>
              <div className="sm:hidden">
                <Logo size="sm" />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="hidden sm:block">
                <AiBadge live={aiLive} />
              </div>
              <span className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-zinc-400 md:inline-flex">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                {aiMode === "live" ? "AI connected" : "Demo AI ready"}
              </span>
              <Link href="/studio">
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Create post</span>
                  <span className="sm:hidden">New</span>
                </Button>
              </Link>
              <Avatar
                name={user.name}
                color={user.avatarColor}
                size={30}
                className="hidden sm:inline-flex"
              />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
