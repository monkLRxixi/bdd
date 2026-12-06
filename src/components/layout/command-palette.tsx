import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  Download,
  Info,
  Monitor,
  Moon,
  PanelLeft,
  Search,
  Settings as SettingsIcon,
  Sun,
  UserRound,
  Zap,
  ZapOff,
  ClipboardPaste,
} from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { accentThemes } from "@/lib/themes";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";
import { useDownloadStore } from "@/stores/downloads";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

/**
 * Ctrl+K palette: navigation, theme switching and animation preferences in one
 * keyboard-driven list.
 */
export function CommandPalette() {
  const navigate = useNavigate();
  const open = useUiStore((state) => state.commandOpen);
  const setCommandOpen = useUiStore((state) => state.setCommandOpen);
  const mode = useUiStore((state) => state.mode);
  const accent = useUiStore((state) => state.accent);
  const motion = useUiStore((state) => state.motion);
  const sidebarCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const setMode = useUiStore((state) => state.setMode);
  const setAccent = useUiStore((state) => state.setAccent);
  const toggleMotion = useUiStore((state) => state.toggleMotion);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const requestParse = useUiStore((state) => state.requestParse);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (path: string) => () => {
      navigate(path);
    };

    const parseClipboard = async () => {
      try {
        const text = (await navigator.clipboard.readText()).trim();
        if (!text) {
          toast("剪贴板是空的");
          return;
        }
        navigate("/");
        requestParse(text);
      } catch {
        toast.error("无法读取剪贴板，请手动粘贴");
      }
    };

    const themeItems: CommandItem[] = [
      {
        id: "mode-light",
        group: "主题",
        label: "浅色模式",
        hint: mode === "light" ? "当前" : undefined,
        icon: <Sun className="size-4" />,
        run: () => setMode("light"),
      },
      {
        id: "mode-dark",
        group: "主题",
        label: "深色模式",
        hint: mode === "dark" ? "当前" : undefined,
        icon: <Moon className="size-4" />,
        run: () => setMode("dark"),
      },
      {
        id: "mode-system",
        group: "主题",
        label: "跟随系统",
        hint: mode === "system" ? "当前" : undefined,
        icon: <Monitor className="size-4" />,
        run: () => setMode("system"),
      },
    ];

    const accentItems: CommandItem[] = accentThemes.map((theme) => ({
      id: `accent-${theme.id}`,
      group: "主题色",
      label: theme.name,
      hint: accent === theme.id ? "当前" : theme.description,
      icon: (
        <span
          className="size-3.5 rounded-full ring-1 ring-black/10 dark:ring-white/20"
          style={{ background: theme.swatch.light }}
        />
      ),
      run: () => setAccent(theme.id),
    }));

    return [
      {
        id: "nav-home",
        group: "导航",
        label: "解析视频",
        hint: "Alt 1",
        icon: <Search className="size-4" />,
        run: go("/"),
      },
      {
        id: "nav-downloads",
        group: "导航",
        label: "下载任务",
        hint: "Alt 2",
        icon: <Download className="size-4" />,
        run: go("/downloads"),
      },
      {
        id: "nav-account",
        group: "导航",
        label: "账号",
        hint: "Alt 3",
        icon: <UserRound className="size-4" />,
        run: go("/account"),
      },
      {
        id: "nav-settings",
        group: "导航",
        label: "设置",
        hint: "Alt 4",
        icon: <SettingsIcon className="size-4" />,
        run: go("/settings"),
      },
      {
        id: "nav-about",
        group: "导航",
        label: "关于",
        hint: "Alt 5",
        icon: <Info className="size-4" />,
        run: go("/about"),
      },
      {
        id: "action-parse",
        group: "操作",
        label: "解析剪贴板中的链接",
        icon: <ClipboardPaste className="size-4" />,
        run: () => void parseClipboard(),
      },
      {
        id: "action-clear",
        group: "操作",
        label: "清空已完成的下载记录",
        icon: <Download className="size-4" />,
        run: () => {
          useDownloadStore.getState().clearFinished();
          toast("已清空下载记录");
        },
      },
      ...themeItems,
      ...accentItems,
      {
        id: "pref-motion",
        group: "偏好",
        label: motion ? "关闭动画效果" : "开启动画效果",
        icon: motion ? (
          <ZapOff className="size-4" />
        ) : (
          <Zap className="size-4" />
        ),
        run: () => toggleMotion(),
      },
      {
        id: "pref-sidebar",
        group: "偏好",
        label: sidebarCollapsed ? "展开侧栏" : "折叠侧栏",
        icon: <PanelLeft className="size-4" />,
        run: () => toggleSidebar(),
      },
    ];
  }, [
    accent,
    mode,
    motion,
    navigate,
    requestParse,
    setAccent,
    setMode,
    sidebarCollapsed,
    toggleMotion,
    toggleSidebar,
  ]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(keyword) ||
        item.group.toLowerCase().includes(keyword) ||
        (item.hint?.toLowerCase().includes(keyword) ?? false),
    );
  }, [items, query]);

  /** Every command closes the palette, whatever it does. */
  const runItem = (item: CommandItem) => {
    item.run();
    setCommandOpen(false);
  };

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keep the highlighted row inside the scroll viewport.
  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const groups = useMemo(() => {
    const map = new Map<string, { item: CommandItem; index: number }[]>();
    filtered.forEach((item, index) => {
      const bucket = map.get(item.group);
      if (bucket) bucket.push({ item, index });
      else map.set(item.group, [{ item, index }]);
    });
    return [...map.entries()];
  }, [filtered]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (filtered.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % filtered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        (index) => (index - 1 + filtered.length) % filtered.length,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = filtered[activeIndex];
      if (target) runItem(target);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setCommandOpen}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden p-0 sm:max-w-[520px]"
      >
        <DialogTitle className="sr-only">命令面板</DialogTitle>
        <DialogDescription className="sr-only">
          搜索页面、切换主题或调整动画偏好
        </DialogDescription>

        <div className="flex items-center gap-2.5 border-b border-border/70 px-3.5">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="搜索页面、主题或命令…"
            className="h-11 w-full bg-transparent text-[14px] outline-none placeholder:text-muted-foreground/70"
          />
          <kbd className="hidden rounded border border-border/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[340px] overflow-y-auto p-1.5">
          {groups.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">
              没有匹配的命令
            </p>
          ) : (
            groups.map(([group, entries]) => (
              <div key={group} className="mb-1 last:mb-0">
                <p className="px-2.5 py-1.5 text-[11px] font-medium tracking-wide text-muted-foreground/70">
                  {group}
                </p>
                {entries.map(({ item, index }) => (
                  <button
                    key={item.id}
                    type="button"
                    data-index={index}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => runItem(item)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                      index === activeIndex
                        ? "bg-accent text-accent-foreground"
                        : "text-foreground/80",
                    )}
                  >
                    <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.hint ? (
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {item.hint}
                      </span>
                    ) : null}
                    {item.hint === "当前" ? (
                      <Check className="size-3.5 shrink-0 text-primary" />
                    ) : null}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-border/70 bg-muted/40 px-3.5 py-2 text-[11px] text-muted-foreground">
          <span>↑↓ 选择</span>
          <span>回车 执行</span>
          <span className="ml-auto">Esc 关闭</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
