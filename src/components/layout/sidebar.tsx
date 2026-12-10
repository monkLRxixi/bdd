import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { Download, Info, Search, Settings, UserRound } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useActiveTaskCount } from "@/stores/downloads";
import { useUiStore } from "@/stores/ui";

function SidebarLink({ to, label, icon, children, collapsed, badge = 0 }: {
  to: string;
  label: string;
  icon: ReactNode;
  children?: ReactNode;
  collapsed: boolean;
  badge?: number;
}) {
  const accessibleLabel = badge > 0 ? `${label}，${badge} 个进行中` : label;

  return (
    <Tooltip disabled={!collapsed}>
      <TooltipTrigger
        render={
          <NavLink
            to={to}
            end
            aria-label={accessibleLabel}
            className={cn(
              "relative flex h-10 w-full min-w-10 items-center rounded-lg text-[13px] font-medium whitespace-nowrap text-sidebar-foreground/70 transition-colors",
              "hover:bg-muted hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
              "aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground",
              "aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-3 aria-[current=page]:before:-start-2 aria-[current=page]:before:w-[3px] aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-sidebar-accent-foreground",
            )}
          />
        }
      >
        {/* Keep the icon anchored to the leading edge as the sidebar resizes. */}
        <span aria-hidden="true" className="relative grid size-10 shrink-0 place-items-center">
          {icon}
          {badge > 0 ? (
            <span className="absolute end-2 top-2 size-2 rounded-full bg-primary opacity-0 ring-2 ring-sidebar group-data-[collapsed=true]/sidebar:opacity-100 motion-safe:transition-opacity" />
          ) : null}
        </span>
        <span aria-hidden="true" className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden group-data-[collapsed=true]/sidebar:opacity-0 motion-safe:transition-opacity">
          <span className="min-w-0 flex-1 truncate">{children ?? label}</span>
          {badge > 0 ? (
            <span className="me-3 shrink-0 rounded-md bg-background/70 px-1.5 py-0.5 text-[11px] tabular-nums">
              {badge}
            </span>
          ) : null}
        </span>
      </TooltipTrigger>
      <TooltipContent side="right">{accessibleLabel}</TooltipContent>
    </Tooltip>
  );
}

function UserCard({ collapsed }: { collapsed: boolean }) {
  const user = useAuthStore((state) => state.user);
  const label = user ? `账号 · ${user.uname}` : "账号 · 未登录";
  const accountDetails = user
    ? user.vip ? user.vipLabel || "大会员" : `Lv${user.level} · 普通账号`
    : "点击扫码登录";

  return (
    <SidebarLink
      to="/account"
      label={label}
      collapsed={collapsed}
      icon={
        <Avatar size="sm" className="size-7 shrink-0">
          {user ? <AvatarImage src={user.face} alt="" referrerPolicy="no-referrer" /> : null}
          <AvatarFallback className="text-[11px]">
            {user ? user.uname.slice(0, 1) || "B" : <UserRound className="size-4" />}
          </AvatarFallback>
        </Avatar>
      }
    >
      <span className="block truncate">{user ? user.uname : "未登录"}</span>
      <span className="block truncate text-[11px] text-muted-foreground">{accountDetails}</span>
    </SidebarLink>
  );
}

export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const activeCount = useActiveTaskCount();

  return (
    <aside
      id="app-sidebar"
      data-collapsed={collapsed}
      className="group/sidebar relative z-20 flex h-full w-[236px] shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar data-[collapsed=true]:w-16 motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out"
    >
      <nav aria-label="主导航" className="flex min-h-0 flex-1 flex-col px-3 pt-2 pb-3">
        <div className="flex flex-col gap-1.5">
          <UserCard collapsed={collapsed} />
          <div aria-hidden="true" className="mx-2 my-1 h-px bg-sidebar-border" />
          <SidebarLink to="/" label="解析视频" collapsed={collapsed} icon={<Search className="size-[18px]" />} />
          <SidebarLink to="/downloads" label="下载任务" collapsed={collapsed} badge={activeCount} icon={<Download className="size-[18px]" />} />
        </div>
        <div className="mt-auto flex flex-col gap-1.5">
          <SidebarLink to="/settings" label="设置" collapsed={collapsed} icon={<Settings className="size-[18px]" />} />
          <SidebarLink to="/about" label="关于" collapsed={collapsed} icon={<Info className="size-[18px]" />} />
        </div>
      </nav>
    </aside>
  );
}
