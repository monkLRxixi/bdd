import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Loader2,
  LogOut,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader, PageShell } from "@/components/common/page";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorText } from "@/lib/api";
import { riseItem, staggerContainer } from "@/lib/motion";
import type { QrLogin } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";

type Status = "loading" | "waiting" | "scanned" | "expired" | "ok" | "error";

const steps = [
  { title: "打开哔哩哔哩客户端", desc: "手机端右上角「扫一扫」" },
  { title: "扫描左侧二维码", desc: "二维码 3 分钟内有效" },
  { title: "在手机上确认登录", desc: "完成后自动跳转" },
];

const benefits = [
  {
    title: "1080P 高清",
    desc: "登录后即可获取 1080P DASH 流",
    vip: false,
  },
  {
    title: "4K / 8K 与 HDR",
    desc: "大会员专属画质",
    vip: true,
  },
  {
    title: "高码率音轨",
    desc: "132K / 192K 音轨与无损音频",
    vip: true,
  },
];

export function AccountPage() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);

  const [qr, setQr] = useState<QrLogin | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const generate = useCallback(async () => {
    setStatus("loading");
    setError("");
    setMessage("正在生成登录二维码…");
    try {
      const data = await api.qrGenerate();
      setQr(data);
      setStatus("waiting");
      setMessage("请使用哔哩哔哩手机客户端扫码");
    } catch (err) {
      setStatus("error");
      setError(errorText(err));
      setMessage("二维码生成失败");
    }
  }, []);

  useEffect(() => {
    if (!user && !qr) void generate();
  }, [user, qr, generate]);

  useEffect(() => {
    if (!qr) return;
    if (status !== "waiting" && status !== "scanned") return;

    let alive = true;
    let timer: number | undefined;

    const tick = async () => {
      try {
        const result = await api.qrPoll(qr.key);
        if (!alive) return;

        if (result.status === "ok") {
          setStatus("ok");
          setMessage("登录成功");
          setQr(null);
          if (result.user) setUser(result.user);
          toast.success("登录成功", { description: result.user?.uname });
          return;
        }

        setStatus(result.status);
        setMessage(result.message);

        if (result.status === "expired") return;
        timer = window.setTimeout(tick, 2000);
      } catch (err) {
        if (!alive) return;
        setStatus("error");
        setError(errorText(err));
        setMessage("轮询登录状态失败");
      }
    };

    timer = window.setTimeout(tick, 1600);
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [qr, status, setUser]);

  const onLogout = async () => {
    try {
      await logout();
      toast("已退出登录");
      setQr(null);
      setStatus("loading");
    } catch (err) {
      toast.error("退出失败", { description: errorText(err) });
    }
  };

  return (
    <PageShell width="narrow">
      <PageHeader
        title="账号"
        description="登录后可下载 1080P 及以上画质，Cookie 仅保存在本机。"
      />

      {user ? (
        <motion.div
          variants={staggerContainer(0.06, 0.04)}
          initial="initial"
          animate="animate"
          className="mt-6 space-y-4"
        >
          <motion.section
            variants={riseItem}
            className="surface-card overflow-hidden p-5 sm:p-6"
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <Avatar size="lg" className="size-16 after:border-primary/20">
                <AvatarImage
                  src={user.face}
                  alt={user.uname}
                  referrerPolicy="no-referrer"
                />
                <AvatarFallback className="text-lg">
                  {user.uname.slice(0, 1) || "B"}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold tracking-tight">
                    {user.uname}
                  </h2>
                  {user.vip ? (
                    <Badge className="gap-1 border-0 bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <Crown className="size-3" />
                      {user.vipLabel || "大会员"}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[10px]">
                      普通账号
                    </Badge>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <UserRound className="size-3.5" /> UID {user.mid}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="size-3.5" /> Lv{user.level}
                  </span>
                  <span className="inline-flex items-center gap-1 text-primary">
                    <ShieldCheck className="size-3.5" /> 已登录
                  </span>
                </div>
              </div>

              <Button variant="outline" size="sm" onClick={onLogout}>
                <LogOut />
                退出登录
              </Button>
            </div>
          </motion.section>

          <motion.div
            variants={riseItem}
            className="grid gap-3 sm:grid-cols-3"
          >
            {benefits.map((item) => {
              const active = !item.vip || user.vip;
              return (
                <div
                  key={item.title}
                  className={cn(
                    "surface-card p-4 transition-opacity",
                    !active && "opacity-60",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[13px] font-medium">{item.title}</p>
                    {active ? (
                      <CheckCircle2 className="size-4 text-primary" />
                    ) : (
                      <Crown className="size-4 text-muted-foreground" />
                    )}
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </motion.div>
        </motion.div>
      ) : (
        <motion.div
          variants={staggerContainer(0.07, 0.04)}
          initial="initial"
          animate="animate"
          className="mt-6 grid gap-4 lg:grid-cols-[320px_1fr]"
        >
          <motion.section
            variants={riseItem}
            className="surface-card flex flex-col items-center p-6"
          >
            <div className="relative overflow-hidden rounded-2xl border border-border bg-white p-3.5">
              {qr ? (
                <QRCodeSVG
                  value={qr.url}
                  size={172}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0d1512"
                />
              ) : (
                <Skeleton className="size-[172px] rounded-lg" />
              )}

              {status === "waiting" || status === "scanned" ? (
                <span className="animate-scan pointer-events-none absolute inset-x-2 top-0 h-10 bg-gradient-to-b from-primary/0 via-primary/25 to-primary/0" />
              ) : null}

              {status === "expired" || status === "error" ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/92 backdrop-blur-sm">
                  <AlertCircle className="size-5 text-muted-foreground" />
                  <span className="text-[11px] text-muted-foreground">
                    {status === "expired" ? "二维码已失效" : "二维码不可用"}
                  </span>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => void generate()}
                    className="mt-1 bg-white"
                  >
                    <RefreshCw />
                    刷新
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex min-h-[18px] items-center gap-1.5 text-[11.5px] text-muted-foreground">
              {status === "loading" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : status === "scanned" ? (
                <CheckCircle2 className="size-3.5 text-primary" />
              ) : status === "waiting" ? (
                <ScanLine className="size-3.5 animate-soft-pulse text-primary" />
              ) : null}
              <span
                className={cn(
                  status === "scanned" && "text-primary",
                  status === "error" && "text-destructive",
                )}
              >
                {message}
              </span>
            </div>

            <Button
              variant="ghost"
              size="sm"
              className="mt-3"
              onClick={() => void generate()}
            >
              <RefreshCw />
              刷新二维码
            </Button>

            {error ? (
              <Alert variant="destructive" className="mt-4 w-full">
                <AlertCircle />
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            ) : null}
          </motion.section>

          <motion.section variants={riseItem} className="surface-card p-6">
            <div className="inline-flex items-center gap-2 rounded-lg bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground">
              <Sparkles className="size-3.5" />
              登录后可获得更多画质
            </div>
            <h2 className="mt-3 text-lg font-semibold tracking-tight">
              扫码登录哔哩哔哩
            </h2>

            <ol className="mt-4 space-y-3">
              {steps.map((step, index) => {
                const done =
                  (index === 0 && status !== "loading") ||
                  (index === 1 && status === "scanned") ||
                  (index === 2 && status === "ok");
                return (
                  <li key={step.title} className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold transition-colors",
                        done
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium">
                        {step.title}
                      </span>
                      <span className="block text-[11.5px] text-muted-foreground">
                        {step.desc}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 space-y-2 border-t border-border/60 pt-4">
              {[
                { label: "普通账号", value: "1080P 高清 · 132K 音轨" },
                { label: "大会员", value: "4K / 8K · HDR · 杜比 / 无损音频" },
                { label: "隐私", value: "Cookie 仅保存于本机应用数据目录" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-start justify-between gap-4 text-xs"
                >
                  <span className="shrink-0 text-muted-foreground">
                    {row.label}
                  </span>
                  <span className="text-right">{row.value}</span>
                </div>
              ))}
            </div>

            <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted-foreground/80">
              <Smartphone className="size-3.5" />
              请使用自己的账号登录，下载内容仅用于个人学习与备份。
            </p>
          </motion.section>
        </motion.div>
      )}
    </PageShell>
  );
}
