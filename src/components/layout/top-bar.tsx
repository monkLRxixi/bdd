import { useLocation } from "react-router-dom";
import {
  Monitor,
  Moon,
  PanelLeft,
  Search,
  Sun,
  Zap,
  ZapOff,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { WindowControls } from "@/components/layout/window-controls";
import { cn } from "@/lib/utils";
import { useUiStore, type ThemeMode } from "@/stores/ui";

const titles: Record<string, string> = {
  "/": "解析视频",
  "/downloads": "下载任务",
  "/account": "账号",
  "/settings": "设置",
  "/about": "关于",
};

const modeLabel: Record<ThemeMode, string> = {
  light: "浅色",
  dark: "深色",
  system: "跟随系统",
};

function ModeIcon({ mode }: { mode: ThemeMode }) {
  if (mode === "light") return <Sun className="size-4" />;
  if (mode === "dark") return <Moon className="size-4" />;
  return <Monitor className="size-4" />;
}

function IconAction({
  label,
  onClick,
  children,
  active,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={onClick}
            className={cn(
              "text-muted-foreground hover:text-foreground",
              active && "text-primary",
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

/** Slim top bar: drag region, page title, quick actions, window controls. */
export function TopBar() {
  const { pathname } = useLocation();
  const mode = useUiStore((state) => state.mode);
  const cycleMode = useUiStore((state) => state.cycleMode);
  const motion = useUiStore((state) => state.motion);
  const toggleMotion = useUiStore((state) => state.toggleMotion);
  const sidebarCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const sidebarAction = sidebarCollapsed ? "展开侧栏" : "折叠侧栏";
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const setCommandOpen = useUiStore((state) => state.setCommandOpen);

  return (
    <header
      data-tauri-drag-region
      className="flex h-11 w-full shrink-0 items-center gap-1 border-b border-border/60 bg-background/85 pr-0 pl-3 backdrop-blur-md select-none"
    >
      <div
        data-tauri-drag-region
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={sidebarAction}
          aria-expanded={!sidebarCollapsed}
          aria-controls="app-sidebar"
          title={sidebarAction}
          onClick={toggleSidebar}
          className="text-muted-foreground hover:text-foreground"
        >
          <PanelLeft className="size-4" />
        </Button>
        <h1 id="current-page-title" className="truncate text-[13px] font-semibold">
          {titles[pathname] ?? "BiliDown"}
        </h1>
      </div>

      <button
        type="button"
        onClick={() => setCommandOpen(true)}
        aria-label="打开命令面板"
        className="group hidden h-7 items-center gap-2 rounded-lg border border-border/70 bg-muted/50 px-2.5 text-[12px] text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground sm:flex"
      >
        <Search className="size-3.5" />
        <span>搜索或执行命令</span>
        <kbd className="rounded border border-border/80 bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          Ctrl K
        </kbd>
      </button>

      <div className="ml-1 flex items-center gap-0.5">
        <IconAction
          label={`主题：${modeLabel[mode]}（点击切换）`}
          onClick={cycleMode}
        >
          <ModeIcon mode={mode} />
        </IconAction>
        <IconAction
          label={motion ? "动画：已开启（点击关闭）" : "动画：已关闭（点击开启）"}
          onClick={toggleMotion}
          active={motion}
        >
          {motion ? (
            <Zap className="size-4" />
          ) : (
            <ZapOff className="size-4" />
          )}
        </IconAction>
      </div>

      <div className="ml-1 self-stretch">
        <WindowControls />
      </div>
    </header>
  );
}
