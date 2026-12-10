import { useEffect, useId, useMemo, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { motion } from "motion/react";
import {
  Bell,
  Check,
  CheckCircle2,
  FolderOpen,
  Loader2,
  Lock,
  Monitor,
  Moon,
  Palette,
  Sun,
  TriangleAlert,
  Volume2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { ParseBackgroundSettings } from "@/components/home/parse-background-settings";
import { PageShell } from "@/components/common/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { api, errorText } from "@/lib/api";
import { riseItem, springSoft, staggerContainer } from "@/lib/motion";
import { playCompleteSound } from "@/lib/sound";
import { accentThemes, type AccentId } from "@/lib/themes";
import type { Settings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useSettingsStore } from "@/stores/settings";
import { useUiStore, type ThemeMode } from "@/stores/ui";

const qualityOptions = [
  { value: 16, label: "360P" },
  { value: 32, label: "480P" },
  { value: 64, label: "720P" },
  { value: 80, label: "1080P", need: "login" as const },
  { value: 112, label: "1080P 高码", need: "vip" as const },
  { value: 120, label: "4K", need: "vip" as const },
  { value: 127, label: "最高可用" },
];

const audioOptions = [
  { value: 30216, label: "64K" },
  { value: 30232, label: "132K" },
  { value: 30280, label: "192K" },
];

const codecOptions = [
  { value: "avc1", label: "AVC", note: "H.264 · 兼容性最好" },
  { value: "hev1", label: "HEVC", note: "H.265 · 压缩效率高" },
  { value: "av01", label: "AV1", note: "体积更小 · 较新播放器" },
];

function Section({
  title,
  description,
  status,
  children,
}: {
  title: string;
  description?: string;
  status?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.section variants={riseItem} className="space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[13.5px] font-semibold">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {status}
      </div>
      <div className="surface-card divide-y divide-border/60 overflow-hidden">
        {children}
      </div>
    </motion.section>
  );
}

function Row({
  title,
  description,
  children,
  stacked,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  stacked?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 px-4 py-3.5 sm:px-5",
        !stacked && "sm:flex-row sm:items-center sm:justify-between sm:gap-6",
      )}
    >
      <div className={cn("min-w-0", !stacked && "sm:max-w-[48%]")}>
        <p className="text-[13.5px] font-medium">{title}</p>
        {description ? (
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      <div className={cn("min-w-0", !stacked && "shrink-0")}>{children}</div>
    </div>
  );
}

function ThemePicker() {
  const accent = useUiStore((state) => state.accent);
  const resolved = useUiStore((state) => state.resolved);
  const setAccent = useUiStore((state) => state.setAccent);
  const layoutId = useId();

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {accentThemes.map((theme) => {
        const active = theme.id === accent;
        const color =
          resolved === "dark" ? theme.swatch.dark : theme.swatch.light;
        return (
          <button
            key={theme.id}
            type="button"
            onClick={() => setAccent(theme.id as AccentId)}
            aria-pressed={active}
            title={theme.description}
            className={cn(
              "group relative flex flex-col items-center gap-2 rounded-xl border px-2 py-3 transition-colors",
              active
                ? "border-primary/40 bg-accent/40"
                : "border-border/60 hover:border-border hover:bg-muted/40",
            )}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={springSoft}
                className="absolute inset-0 rounded-xl ring-1 ring-primary/30"
              />
            ) : null}
            <span
              className="relative z-10 grid size-7 place-items-center rounded-full ring-1 ring-black/10 dark:ring-white/20"
              style={{ background: color }}
            >
              {active ? (
                <Check
                  className={cn(
                    "size-3.5",
                    theme.id === "amber" || theme.id === "graphite"
                      ? "text-black/80 dark:text-black/80"
                      : "text-white",
                  )}
                  strokeWidth={3}
                />
              ) : null}
            </span>
            <span className="relative z-10 text-[11.5px] font-medium">
              {theme.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

type SaveState = "idle" | "pending" | "saving" | "saved" | "error";

export function SettingsPage() {
  const settings = useSettingsStore((state) => state.settings);
  const loaded = useSettingsStore((state) => state.loaded);
  const saveSettings = useSettingsStore((state) => state.save);

  const user = useAuthStore((state) => state.user);
  const mode = useUiStore((state) => state.mode);
  const setMode = useUiStore((state) => state.setMode);
  const motionOn = useUiStore((state) => state.motion);
  const setMotion = useUiStore((state) => state.setMotion);
  const sidebarCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  const [draft, setDraft] = useState<Settings>(settings);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");
  const [ffmpeg, setFfmpeg] = useState<{
    state: "idle" | "checking" | "ok" | "error";
    message: string;
  }>({ state: "idle", message: "" });

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings],
  );

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  // Auto-save, like the desktop client's settings page.
  useEffect(() => {
    if (!loaded) return;
    if (!dirty) {
      setSaveState((current) => (current === "pending" ? "idle" : current));
      return;
    }
    setSaveState("pending");
    const timer = window.setTimeout(async () => {
      setSaveState("saving");
      try {
        await saveSettings(draft);
        setSaveState("saved");
        setSaveError("");
      } catch (error) {
        setSaveState("error");
        setSaveError(errorText(error));
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [draft, dirty, loaded, saveSettings]);

  // Flush pending edits when leaving the page.
  const latest = useRef({ draft, dirty, loaded });
  latest.current = { draft, dirty, loaded };
  useEffect(
    () => () => {
      const current = latest.current;
      if (current.loaded && current.dirty) {
        useSettingsStore.getState().save(current.draft).catch(() => {});
      }
    },
    [],
  );

  const pickDirectory = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        defaultPath: draft.downloadDir || undefined,
      });
      if (typeof selected === "string") update("downloadDir", selected);
    } catch (error) {
      toast.error("无法选择目录", { description: errorText(error) });
    }
  };

  const openDirectory = async () => {
    if (!draft.downloadDir) {
      toast("请先选择下载目录");
      return;
    }
    try {
      await openPath(draft.downloadDir);
    } catch (error) {
      toast.error("无法打开目录", { description: errorText(error) });
    }
  };

  const checkFfmpeg = async () => {
    setFfmpeg({ state: "checking", message: "正在检测 ffmpeg…" });
    try {
      const result = await api.checkFfmpeg(draft.ffmpegPath);
      setFfmpeg({ state: "ok", message: result.version || "ffmpeg 可用" });
    } catch (error) {
      setFfmpeg({ state: "error", message: errorText(error) });
    }
  };

  const can1080 = !!user;
  const canVip = !!user?.vip;

  return (
    <PageShell>
      <motion.div
        variants={staggerContainer(0.06, 0.04)}
        initial="initial"
        animate="animate"
        className="space-y-6"
      >
        <Section title="外观" description="主题、配色与动画效果。">
          <Row title="主题模式" description="跟随系统会随系统外观自动切换。">
            <Segmented<ThemeMode>
              ariaLabel="主题模式"
              value={mode}
              onValueChange={setMode}
              className="w-full sm:w-[260px]"
              options={[
                { value: "light", label: "浅色", icon: <Sun className="size-3.5" /> },
                { value: "dark", label: "深色", icon: <Moon className="size-3.5" /> },
                {
                  value: "system",
                  label: "系统",
                  icon: <Monitor className="size-3.5" />,
                },
              ]}
            />
          </Row>

          <Row
            stacked
            title={
              <span className="inline-flex items-center gap-1.5">
                <Palette className="size-3.5 text-muted-foreground" />
                主题色
              </span>
            }
            description="强调色会同步应用到按钮、进度条与选中状态。"
          >
            <ThemePicker />
          </Row>

          <Row
            title={
              <span className="inline-flex items-center gap-1.5">
                <Zap className="size-3.5 text-muted-foreground" />
                动画效果
              </span>
            }
            description="页面过渡、列表增删与进度动画。关闭后界面将立即切换。"
          >
            <Switch
              checked={motionOn}
              onCheckedChange={(checked) => setMotion(checked)}
            />
          </Row>

          <Row stacked title="解析视频背景" description="主题网格和纯色随外观变化，自定义图片仅保存在本机。">
            <ParseBackgroundSettings />
          </Row>

          <Row title="紧凑侧栏" description="只显示图标，为内容让出更多空间。">
            <Switch
              checked={sidebarCollapsed}
              onCheckedChange={() => toggleSidebar()}
            />
          </Row>
        </Section>

        <Section
          title="下载"
          description="目录、并发与默认画质。"
          status={
            <span
              role="status"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground",
                saveState === "error" && "bg-destructive/10 text-destructive",
              )}
            >
              {saveState === "pending" || saveState === "saving" ? (
                <Loader2 aria-hidden="true" className="size-3 animate-spin" />
              ) : saveState === "error" ? (
                <TriangleAlert aria-hidden="true" className="size-3" />
              ) : (
                <CheckCircle2 aria-hidden="true" className="size-3" />
              )}
              {saveState === "pending" ? "待保存…" :
                saveState === "saving" ? "保存中…" :
                saveState === "error" ? saveError || "保存失败" :
                saveState === "saved" ? "已自动保存" : "自动保存"}
            </span>
          }
        >
          <Row
            stacked
            title="下载目录"
            description="视频、音频与封面都会保存到这个目录。"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={draft.downloadDir}
                onChange={(event) => update("downloadDir", event.target.value)}
                placeholder="选择下载目录…"
                className="h-9 w-full max-w-[460px] font-mono text-xs"
              />
              <Button variant="outline" size="sm" onClick={pickDirectory}>
                <FolderOpen />
                更改
              </Button>
              <Button variant="ghost" size="sm" onClick={openDirectory}>
                打开目录
              </Button>
            </div>
          </Row>

          <Row
            title="同时下载"
            description="任务较多时建议 2 个以内，避免触发站点限流。"
          >
            <Segmented<string>
              ariaLabel="并发数"
              value={String(draft.concurrency)}
              onValueChange={(value) => update("concurrency", Number(value))}
              className="w-full sm:w-[260px]"
              options={[1, 2, 3, 4].map((value) => ({
                value: String(value),
                label: `${value} 个`,
              }))}
            />
          </Row>

          <Row
            stacked
            title="默认画质"
            description="未登录时 DASH 实际最高 480P；登录后解锁 1080P，大会员解锁更高画质。"
          >
            <div className="flex flex-wrap gap-1.5">
              {qualityOptions.map((option) => {
                const locked =
                  option.need === "login"
                    ? !can1080
                    : option.need === "vip"
                      ? !canVip
                      : false;
                const active = draft.qn === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={locked}
                    title={
                      locked
                        ? option.need === "vip"
                          ? "需要大会员"
                          : "需要登录"
                        : undefined
                    }
                    onClick={() => update("qn", option.value)}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] transition-colors",
                      active
                        ? "border-primary/40 bg-accent text-accent-foreground"
                        : "border-border/70 hover:border-border hover:bg-muted/40",
                      locked && "cursor-not-allowed opacity-45",
                    )}
                  >
                    {option.label}
                    {locked ? <Lock className="size-3" /> : null}
                  </button>
                );
              })}
            </div>
          </Row>

          <Row title="默认编码" description="下载时会自动回退到可用编码。">
            <Segmented<string>
              ariaLabel="默认编码"
              value={draft.codec}
              onValueChange={(value) => update("codec", value)}
              className="w-full sm:w-[260px]"
              options={codecOptions.map((option) => ({
                value: option.value,
                label: option.label,
                hint: undefined,
              }))}
            />
          </Row>

          <Row title="默认音轨" description="仅音频与 DASH 模式使用。">
            <Segmented<string>
              ariaLabel="默认音轨"
              value={String(draft.audioId)}
              onValueChange={(value) => update("audioId", Number(value))}
              className="w-full sm:w-[260px]"
              options={audioOptions.map((option) => ({
                value: String(option.value),
                label: option.label,
              }))}
            />
          </Row>

          <Row title="同时保存封面" description="下载视频时额外保存一张 JPG 封面。">
            <Switch
              checked={draft.saveCover}
              onCheckedChange={(checked) => update("saveCover", checked)}
            />
          </Row>
        </Section>

        <Section title="通知" description="下载完成时的提示方式。">
          <Row
            title={
              <span className="inline-flex items-center gap-1.5">
                <Bell className="size-3.5 text-muted-foreground" />
                下载完成提示
              </span>
            }
            description="任务完成或失败时弹出提示。"
          >
            <Switch
              checked={draft.notifyOnComplete}
              onCheckedChange={(checked) => update("notifyOnComplete", checked)}
            />
          </Row>

          <Row
            title={
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="size-3.5 text-muted-foreground" />
                下载完毕响铃
              </span>
            }
            description="播放一声提示音。"
          >
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="xs" onClick={playCompleteSound}>
                试听
              </Button>
              <Switch
                checked={draft.soundOnComplete}
                onCheckedChange={(checked) =>
                  update("soundOnComplete", checked)
                }
              />
            </div>
          </Row>
        </Section>

        <Section title="高级" description="合并工具与版本信息。">
          <Row
            stacked
            title="ffmpeg 路径"
            description="DASH 模式需要 ffmpeg 合并音视频；单文件 MP4 模式不需要。"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={draft.ffmpegPath}
                onChange={(event) => update("ffmpegPath", event.target.value)}
                placeholder="ffmpeg 或 D:\\ffmpeg\\bin\\ffmpeg.exe"
                className="h-9 w-full max-w-[360px] font-mono text-xs"
              />
              <Button variant="outline" size="sm" onClick={checkFfmpeg}>
                检测
              </Button>
              {ffmpeg.state === "checking" ? (
                <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
              ) : ffmpeg.state === "ok" ? (
                <span className="max-w-[280px] truncate text-[11.5px] text-primary">
                  {ffmpeg.message}
                </span>
              ) : ffmpeg.state === "error" ? (
                <span className="text-[11.5px] text-destructive">
                  {ffmpeg.message}
                </span>
              ) : null}
            </div>
          </Row>

          <Row title="命名规则" description="单 P：标题.mp4 · 多 P：标题/P01 分P标题.mp4">
            <code className="rounded-md border border-border bg-muted/40 px-2 py-1 font-mono text-[11px]">
              %title%
            </code>
          </Row>

          <Row title="版本" description="BiliDown 桌面端。">
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className="font-mono">
                {__APP_VERSION__}
              </Badge>
              <Dialog>
                <DialogTrigger
                  render={
                    <Button variant="link" size="xs" className="h-auto px-0" />
                  }
                >
                  详情
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>BiliDown {__APP_VERSION__}</DialogTitle>
                    <DialogDescription>
                      Tauri 2 + React 19 + shadcn/ui 构建的 B 站视频下载器。
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 text-xs text-muted-foreground">
                    <div className="flex justify-between gap-4">
                      <span>应用数据</span>
                      <span className="text-right font-mono break-all">
                        %APPDATA%\com.echoism.bilibili-down
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span>下载目录</span>
                      <span className="text-right font-mono break-all">
                        {settings.downloadDir || "默认下载目录"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span>登录状态</span>
                      <span>{user ? `已登录 · ${user.uname}` : "未登录"}</span>
                    </div>
                    <p className="border-t border-border/70 pt-3 leading-relaxed">
                      仅供个人学习与备份使用，请遵守哔哩哔哩用户协议与著作权法。
                      Cookie 仅保存在本机，不会上传。
                    </p>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </Row>
        </Section>
      </motion.div>

      <footer className="mt-10 flex items-center gap-2 border-t border-border/60 pt-4 text-[11px] text-muted-foreground/70">
        <FolderOpen className="size-3.5" />
        BiliDown · 仅供个人学习与备份使用
      </footer>
    </PageShell>
  );
}
