import { useRef } from "react";
import { motion } from "motion/react";
import {
  ClipboardPaste,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { riseItem } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  busy: boolean;
}

/** The single entry point of the app: paste a link, press Enter. */
export function SearchBar({ value, onChange, onSubmit, busy }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        toast("剪贴板是空的");
        return;
      }
      onChange(text);
      inputRef.current?.focus();
    } catch {
      toast.error("无法读取剪贴板，请手动粘贴");
    }
  };

  return (
    <motion.form
      variants={riseItem}
      initial="initial"
      animate="animate"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className={cn(
        "group relative flex w-full items-center gap-1 rounded-2xl border border-border/80 bg-card p-1.5",
        "shadow-[var(--shadow-card)] transition-colors",
        "focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10",
      )}
    >
      <Search className="ml-2.5 size-4 shrink-0 text-muted-foreground transition-colors group-focus-within:text-primary" />

      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label="BV 号或视频链接"
          placeholder="粘贴 BV 号或视频链接，回车解析"
        disabled={busy}
        autoFocus
        className="h-11 min-w-0 flex-1 bg-transparent px-2 text-[15px] outline-none placeholder:text-muted-foreground/70 disabled:opacity-60"
      />

      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="清空"
          title="清空"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          disabled={busy}
          className="text-muted-foreground"
        >
          <X />
        </Button>
      ) : null}

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="粘贴"
        title="粘贴剪贴板内容"
        onClick={paste}
        disabled={busy}
        className="text-muted-foreground"
      >
        <ClipboardPaste />
      </Button>

      <Button
        type="submit"
        disabled={!value.trim() || busy}
        className="h-10 rounded-xl px-4 text-[13px]"
      >
        {busy ? <Loader2 className="animate-spin" /> : <Search />}
        {busy ? "解析中" : "解析"}
      </Button>
    </motion.form>
  );
}
