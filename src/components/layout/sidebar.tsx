import { Link, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import {
  Download,
  Info,
  Search,
  Settings as SettingsIcon,
  UserRound,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useActiveTaskCount } from "@/stores/downloads";
import { useUiStore } from "@/stores/ui";

const EXPANDED = 236;
const COLLAPSED = 68;

interface NavItemProps {
  to: string;
  label: string;
  icon: React.ReactNode;
  collapsed: boolean;
  badge?: number;
}

function NavItem({ to, label, icon, collapsed, badge }: NavItemProps) {
  const { pathname } = useLocation();
  const active = pathname === to;

  const link = (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-10 items-center rounded-xl text-[13px] font-medium transition-colors",
        collapsed ? "justify-center px-0" : "gap-3 px-3",
        active
          ? "text-sidebar-accent-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
      )}
    >
      {active ? (
        <motion.span
          layoutId="sidebar-active"
          transition={springSoft}
          className="absolute inset-0 rounded-xl bg-sidebar-accent ring-1 ring-inset ring-primary/15"
        />
      ) : null}

      <span className="relative z-10 flex size-5 shrink-0 items-center justify-center">
        {icon}
        {collapsed && badge ? (
          <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-primary ring-2 ring-sidebar" />
        ) : null}
      </span>

      <span
        className={cn(
          "relative z-10 truncate transition-all duration-200",
          collapsed ? "max-w-0 opacity-0" : "max-w-[150px] opacity-100",
        )}
      >
        {label}
      </span>

      {!collapsed && badge ? (
        <motion.span
          key={badge}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={springSoft}
          className="relative z-10 ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums"
        >
          {badge}
        </motion.span>
      ) : null}
    </Link>
  );

  if (!collapsed) return link;

  return (
    <Tooltip>
      <TooltipTrigger render={link} />
      <TooltipContent side="right">
        {label}
        {badge ? ` · ${badge} 个进行中` : ""}
      </TooltipContent>
    </Tooltip>
  );
}

function UserCard({ collapsed }: { collapsed: boolean }) {
  const user = useAuthStore((state) => state.user);

  const content = (
    <Link
      to="/account"
      aria-label="账号"
      className={cn(
        "flex items-center rounded-xl transition-colors hover:bg-sidebar-accent/60",
        collapsed ? "justify-center p-1.5" : "gap-2.5 p-2",
      )}
    >
      <Avatar size="sm" className="size-8 shrink-0">
        {user ? (
          <AvatarImage
            src={user.face}
            alt={user.uname}
            referrerPolicy="no-referrer"
          />
        ) : null}
        <AvatarFallback className="text-[11px]">
          {user ? user.uname.slice(0, 1) || "B" : <UserRound className="size-4" />}
        </AvatarFallback>
      </Avatar>

      <div
        className={cn(
          "min-w-0 transition-all duration-200",
          collapsed ? "max-w-0 opacity-0" : "max-w-[150px] opacity-100",
        )}
      >
        <p className="truncate text-[13px] font-medium">
          {user ? user.uname : "未登录"}
        </p>
        <p className="truncate text-[11px] text-muted-foreground">
          {user
            ? user.vip
              ? user.vipLabel || "大会员"
              : `Lv${user.level} · 普通账号`
            : "点击扫码登录"}
        </p>
      </div>
    </Link>
  );

  if (!collapsed) return content;

  return (
    <Tooltip>
      <TooltipTrigger render={content} />
      <TooltipContent side="right">
        {user ? `已登录 · ${user.uname}` : "未登录 · 点击扫码登录"}
      </TooltipContent>
    </Tooltip>
  );
}

/** Primary navigation: brand, main routes, account and secondary routes. */
export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const activeCount = useActiveTaskCount();

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? COLLAPSED : EXPANDED }}
      transition={springSoft}
      className="relative z-20 flex h-full shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar"
    >
      <div
        data-tauri-drag-region
        className={cn(
          "flex h-11 shrink-0 items-center gap-2.5",
          collapsed ? "justify-center px-0" : "px-4",
        )}
      >
        <img
          src="/bdd-icon.png"
          alt="BiliDown"
          className="size-6 shrink-0 rounded-md"
          draggable={false}
        />
        <span
          className={cn(
            "truncate text-[14px] font-semibold tracking-tight transition-all duration-200",
            collapsed ? "max-w-0 opacity-0" : "max-w-[140px] opacity-100",
          )}
        >
          BiliDown
        </span>
      </div>

      <nav
        aria-label="主导航"
        className={cn(
          "flex flex-col gap-1",
          collapsed ? "items-center px-2" : "px-3",
        )}
      >
        <NavItem
          to="/"
          label="解析视频"
          collapsed={collapsed}
          icon={<Search className="size-[18px]" strokeWidth={1.9} />}
        />
        <NavItem
          to="/downloads"
          label="下载任务"
          collapsed={collapsed}
          badge={activeCount}
          icon={<Download className="size-[18px]" strokeWidth={1.9} />}
        />
      </nav>

      <div
        className={cn(
          "mt-auto flex flex-col gap-1 pb-3",
          collapsed ? "items-center px-2" : "px-3",
        )}
      >
        <UserCard collapsed={collapsed} />

        <div className="my-1 h-px w-full bg-sidebar-border/70" />

        <NavItem
          to="/settings"
          label="设置"
          collapsed={collapsed}
          icon={<SettingsIcon className="size-[18px]" strokeWidth={1.9} />}
        />
        <NavItem
          to="/about"
          label="关于"
          collapsed={collapsed}
          icon={<Info className="size-[18px]" strokeWidth={1.9} />}
        />
      </div>
    </motion.aside>
  );
}
