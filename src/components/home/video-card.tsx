import { motion } from "motion/react";
import {
  Calendar,
  ExternalLink,
  Eye,
  MessageSquare,
  ThumbsUp,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { openUrl } from "@tauri-apps/plugin-opener";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { riseItem } from "@/lib/motion";
import { formatCount, formatDate, formatDuration } from "@/lib/format";
import type { VideoInfo } from "@/lib/types";
import { cn } from "@/lib/utils";

function Stat({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground tabular-nums">
      {icon}
      {children}
    </span>
  );
}

/** Parsed video summary: cover, title, owner, stats. */
export function VideoCard({ video }: { video: VideoInfo }) {
  const openSource = () =>
    openUrl(`https://www.bilibili.com/video/${video.bvid}`).catch(() =>
      toast.error("无法打开浏览器"),
    );

  return (
    <motion.section
      variants={riseItem}
      className="surface-card overflow-hidden p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        <a
          href={`https://www.bilibili.com/video/${video.bvid}`}
          onClick={(event) => {
            event.preventDefault();
            openSource();
          }}
          className="group relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-muted ring-1 ring-border/60 sm:w-[248px]"
        >
          <img
            src={video.cover}
            alt={video.title}
            referrerPolicy="no-referrer"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
          <span className="absolute right-1.5 bottom-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white tabular-nums backdrop-blur-xs">
            {formatDuration(video.duration)}
          </span>
        </a>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <h2 className="line-clamp-2 text-[16px] leading-snug font-semibold tracking-tight">
              {video.title}
            </h2>
            <button
              type="button"
              aria-label="在浏览器打开"
              title="在浏览器打开"
              onClick={openSource}
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ExternalLink className="size-3.5" />
            </button>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <Avatar size="sm" className="size-6">
              <AvatarImage
                src={video.ownerFace}
                alt={video.ownerName}
                referrerPolicy="no-referrer"
              />
              <AvatarFallback className="text-[10px]">
                {video.ownerName.slice(0, 1) || "U"}
              </AvatarFallback>
            </Avatar>
            <span className="truncate text-[12.5px] text-muted-foreground">
              {video.ownerName}
            </span>
            {video.chargeable ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">
                <Zap className="size-2.5" />
                充电专属
              </span>
            ) : null}
          </div>

          {video.desc ? (
            <p className="mt-2.5 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground/90">
              {video.desc}
            </p>
          ) : null}

          <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-3">
            <Stat icon={<Eye className="size-3.5" />}>
              {formatCount(video.views)}
            </Stat>
            <Stat icon={<MessageSquare className="size-3.5" />}>
              {formatCount(video.danmaku)}
            </Stat>
            <Stat icon={<ThumbsUp className="size-3.5" />}>
              {formatCount(video.likes)}
            </Stat>
            <Stat icon={<Calendar className="size-3.5" />}>
              {formatDate(video.pubdate)}
            </Stat>
            <Badge
              variant="secondary"
              className={cn("ml-auto font-mono text-[10px]")}
            >
              {video.bvid}
            </Badge>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
