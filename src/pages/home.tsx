import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Link2, ListChecks, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfigCard } from "@/components/home/config-card";
import { PartsCard } from "@/components/home/parts-card";
import { RecentList } from "@/components/home/recent-list";
import { SearchBar } from "@/components/home/search-bar";
import { VideoCard } from "@/components/home/video-card";
import { api, errorText } from "@/lib/api";
import { riseItem, staggerContainer } from "@/lib/motion";
import type {
  DownloadKind,
  DownloadMode,
  DownloadRequest,
  StreamsPayload,
  VideoInfo,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDownloadStore } from "@/stores/downloads";
import { useHistoryStore } from "@/stores/history";
import { useSettingsStore } from "@/stores/settings";
import { useUiStore } from "@/stores/ui";

const hints = [
  { icon: <Link2 className="size-3.5" />, text: "支持 BV / av 号与 b23.tv 短链" },
  { icon: <ListChecks className="size-3.5" />, text: "多 P 批量选择下载" },
  { icon: <Sparkles className="size-3.5" />, text: "DASH 高画质音视频合并" },
];

function ParsingSkeleton() {
  return (
    <div className="mx-auto mt-6 w-full max-w-[680px] space-y-3">
      <div className="surface-card flex gap-4 p-4">
        <Skeleton className="aspect-video w-[180px] shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [video, setVideo] = useState<VideoInfo | null>(null);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(
    () => new Set([0]),
  );
  const [previewIndex, setPreviewIndex] = useState(0);
  const [streams, setStreams] = useState<StreamsPayload | null>(null);
  const [streamsLoading, setStreamsLoading] = useState(false);
  const [streamsError, setStreamsError] = useState("");

  const [mode, setMode] = useState<DownloadMode>("dash");
  const [kind, setKind] = useState<DownloadKind>("video");
  const [qn, setQn] = useState(0);
  const [codec, setCodec] = useState("avc1");
  const [audioId, setAudioId] = useState<number | null>(null);
  const [saveCover, setSaveCover] = useState(true);
  const [starting, setStarting] = useState(false);

  const lastClicked = useRef<number | null>(null);

  const settings = useSettingsStore((state) => state.settings);
  const addTask = useDownloadStore((state) => state.addTask);
  const pushHistory = useHistoryStore((state) => state.push);
  const parseRequest = useUiStore((state) => state.parseRequest);
  const clearParseRequest = useUiStore((state) => state.clearParseRequest);

  useEffect(() => {
    setSaveCover(settings.saveCover);
  }, [settings.saveCover]);

  const parse = useCallback(
    async (raw?: string) => {
      const text = (raw ?? input).trim();
      if (!text || busy) return;
      setBusy(true);
      setError("");
      setVideo(null);
      setStreams(null);
      setSelectedPages(new Set([0]));
      setPreviewIndex(0);
      lastClicked.current = null;
      try {
        const target = await api.resolveTarget(text);
        const info = await api.videoInfo(target.bvid, target.aid);
        setVideo(info);
        pushHistory({
          bvid: info.bvid,
          aid: info.aid,
          title: info.title,
          cover: info.cover,
          ownerName: info.ownerName,
          duration: info.duration,
          pages: info.pages.length,
          at: Date.now(),
        });
      } catch (err) {
        setError(errorText(err));
      } finally {
        setBusy(false);
      }
    },
    [busy, input, pushHistory],
  );

  const parseRef = useRef(parse);
  parseRef.current = parse;

  // The command palette can ask the home page to parse a link.
  useEffect(() => {
    if (!parseRequest) return;
    setInput(parseRequest.text);
    void parseRef.current(parseRequest.text);
    clearParseRequest();
  }, [parseRequest, clearParseRequest]);

  // Fetch available streams whenever the previewed part changes.
  useEffect(() => {
    if (!video) return;
    const page = video.pages[previewIndex];
    if (!page) return;

    let alive = true;
    setStreamsLoading(true);
    setStreams(null);
    setStreamsError("");

    api
      .streams(video.bvid, page.cid)
      .then((payload) => {
        if (!alive) return;
        setStreams(payload);
        const preferred = useSettingsStore.getState().settings;
        const preferredQuality =
          payload.qualities.find((item) => item.id === preferred.qn) ??
          payload.qualities[0];
        const nextQn = preferredQuality?.id ?? 0;
        setQn(nextQn);
        const codecs = preferredQuality?.codecs ?? [];
        setCodec(
          codecs.includes(preferred.codec)
            ? preferred.codec
            : (codecs[0] ?? "avc1"),
        );
        setAudioId(
          payload.audios.some((item) => item.id === preferred.audioId)
            ? preferred.audioId
            : (payload.audios[0]?.id ?? null),
        );
        setMode(payload.qualities.length > 0 ? "dash" : "mp4");
        if (payload.qualities.length === 0 && !payload.mp4) {
          setStreamsError("没有可用的视频流，可能需要登录或大会员权限");
        }
      })
      .catch((err) => {
        if (alive) setStreamsError(errorText(err));
      })
      .finally(() => {
        if (alive) setStreamsLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [video, previewIndex]);

  const quality = useMemo(
    () => streams?.qualities.find((item) => item.id === qn),
    [streams, qn],
  );

  const selectedCount = selectedPages.size;

  const togglePage = useCallback(
    (index: number, shift = false) => {
      setSelectedPages((current) => {
        const next = new Set(current);
        const anchor = lastClicked.current;
        if (shift && anchor != null && anchor !== index) {
          const [from, to] = anchor < index ? [anchor, index] : [index, anchor];
          const shouldSelect = !next.has(index);
          for (let i = from; i <= to; i += 1) {
            if (shouldSelect) next.add(i);
            else next.delete(i);
          }
        } else if (next.has(index)) {
          next.delete(index);
        } else {
          next.add(index);
        }
        return next;
      });
      lastClicked.current = index;
      // Streams are fetched for the previewed part, so follow the last click.
      setPreviewIndex(index);
    },
    [],
  );

  const selectAll = useCallback(() => {
    if (!video) return;
    setSelectedPages(new Set(video.pages.map((_, index) => index)));
  }, [video]);

  const invertSelection = useCallback(() => {
    if (!video) return;
    setSelectedPages(
      new Set(
        video.pages
          .map((_, index) => index)
          .filter((index) => !selectedPages.has(index)),
      ),
    );
  }, [video, selectedPages]);

  const clearSelection = useCallback(() => setSelectedPages(new Set()), []);

  // "A" toggles every part, like the desktop client.
  useEffect(() => {
    if (!video?.isMulti) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "a") return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      if (selectedPages.size === video.pages.length) clearSelection();
      else selectAll();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [video, selectedPages, selectAll, clearSelection]);

  const handleQnChange = (nextQn: number) => {
    setQn(nextQn);
    const next = streams?.qualities.find((item) => item.id === nextQn);
    if (next && !next.codecs.includes(codec)) {
      setCodec(next.codecs[0] ?? "avc1");
    }
  };

  const canDownload =
    !!video &&
    selectedCount > 0 &&
    !starting &&
    (kind === "cover"
      ? !!video.cover
      : kind === "audio"
        ? !streamsLoading && !!audioId
        : !streamsLoading &&
          (mode === "dash" ? !!quality && !!audioId : !!streams?.mp4));

  const startDownload = async () => {
    if (!video || !canDownload) return;
    const picked = video.pages.filter((_, index) => selectedPages.has(index));
    if (picked.length === 0) return;
    // A cover is per video, not per part: one task is enough.
    const pages = kind === "cover" ? picked.slice(0, 1) : picked;

    const qualityLabel =
      kind === "cover"
        ? "封面"
        : kind === "audio"
          ? "音频 M4A"
          : mode === "dash"
            ? (quality?.label ?? "高清")
            : (streams?.mp4?.label ?? "MP4");

    const requests: DownloadRequest[] = pages.map((page) => ({
      id: crypto.randomUUID(),
      bvid: video.bvid,
      cid: page.cid,
      title: video.title,
      part: page.part,
      page: page.page,
      isMulti: video.isMulti,
      qn: mode === "dash" ? qn : (streams?.mp4?.quality ?? 80),
      codec,
      mode,
      kind,
      audioId: mode === "dash" || kind === "audio" ? audioId : null,
      dir: settings.downloadDir,
      saveCover,
      cover: video.cover,
      sourceUrl: `https://www.bilibili.com/video/${video.bvid}${
        video.isMulti ? `?p=${page.page}` : ""
      }`,
    }));

    setStarting(true);
    // Register tasks before the backend can emit their first progress events.
    requests.forEach((request) => addTask(request, qualityLabel));

    let failures = 0;
    let firstError = "";
    for (const request of requests) {
      try {
        await api.startDownload(request);
      } catch (err) {
        failures += 1;
        if (!firstError) firstError = errorText(err);
        useDownloadStore.getState().remove(request.id);
      }
    }

    if (failures === requests.length) {
      toast.error("无法开始下载", { description: firstError });
    } else {
      if (failures > 0) {
        toast.error(`${failures} 个任务启动失败`, { description: firstError });
      } else if (kind === "cover") {
        toast.success("已开始保存封面", { description: video.title });
      } else {
        toast.success(
          requests.length > 1
            ? `已加入 ${requests.length} 个下载任务`
            : "已加入下载列表",
          {
            description: `${video.title}${
              requests.length > 1 ? ` · 共 ${requests.length} 个分 P` : ""
            }`,
          },
        );
      }
      navigate("/downloads");
    }
    setStarting(false);
  };

  return (
    <div className="relative min-h-full w-full">
      {/* Ambient backdrop, only meaningful on the empty state. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-[460px] transition-opacity duration-500",
          video ? "opacity-40" : "opacity-100",
        )}
      >
        <div className="hero-backdrop absolute inset-0" />
        <div className="animate-blob absolute -top-28 left-1/2 size-[460px] -translate-x-1/2 rounded-full bg-primary/12 blur-3xl" />
      </div>

      <div
        className={cn(
          "relative mx-auto flex w-full max-w-[1080px] flex-col px-6 sm:px-8",
          video
            ? "pt-7 pb-16"
            : "min-h-[calc(100vh-44px)] justify-center pt-10 pb-16",
        )}
      >
        <AnimatePresence initial={false}>
          {!video ? (
            <motion.div
              key="hero-heading"
              variants={riseItem}
              initial="initial"
              animate="animate"
              exit="exit"
              className="mx-auto mb-6 w-full max-w-[680px] text-center"
            >
              <h1 className="text-[28px] leading-tight font-semibold tracking-tight sm:text-[32px]">
                下载哔哩哔哩视频
              </h1>
              <p className="mt-2.5 text-[13.5px] text-muted-foreground">
                粘贴链接，选择分 P 与画质，其余交给 BiliDown
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="mx-auto w-full max-w-[680px]">
          <SearchBar
            value={input}
            onChange={setInput}
            onSubmit={() => parse()}
            busy={busy}
          />
        </div>

        {error ? (
          <Alert
            variant="destructive"
            className="mx-auto mt-3 w-full max-w-[680px]"
          >
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {busy ? <ParsingSkeleton /> : null}

        <AnimatePresence initial={false}>
          {!video && !busy ? (
            <motion.div
              key="empty-extras"
              variants={staggerContainer(0.06, 0.05)}
              initial="initial"
              animate="animate"
              exit="exit"
              className="mx-auto w-full max-w-[680px]"
            >
              <motion.div
                variants={riseItem}
                className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2"
              >
                {hints.map((hint) => (
                  <span
                    key={hint.text}
                    className="inline-flex items-center gap-1.5 text-[11.5px] text-muted-foreground/80"
                  >
                    {hint.icon}
                    {hint.text}
                  </span>
                ))}
              </motion.div>
              <RecentList onPick={(bvid) => void parse(bvid)} />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {video ? (
          <motion.section
            variants={staggerContainer(0.07, 0.05)}
            initial="initial"
            animate="animate"
            className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_368px]"
          >
            <div className="min-w-0 space-y-4">
              <VideoCard video={video} />
              {video.isMulti ? (
                <PartsCard
                  pages={video.pages}
                  selected={selectedPages}
                  onToggle={togglePage}
                  onSelectAll={selectAll}
                  onInvert={invertSelection}
                  onClear={clearSelection}
                />
              ) : null}
            </div>

            <div className="lg:sticky lg:top-6">
              <ConfigCard
                video={video}
                kind={kind}
                onKindChange={setKind}
                mode={mode}
                onModeChange={setMode}
                streams={streams}
                loading={streamsLoading}
                error={streamsError}
                qn={qn}
                onQnChange={handleQnChange}
                codec={codec}
                onCodecChange={setCodec}
                audioId={audioId}
                onAudioIdChange={setAudioId}
                saveCover={saveCover}
                onSaveCoverChange={setSaveCover}
                selectedCount={selectedCount}
                canDownload={canDownload}
                starting={starting}
                onStart={() => void startDownload()}
              />
            </div>
          </motion.section>
        ) : null}
      </div>
    </div>
  );
}
