/**
 * Accent themes.
 *
 * Every theme is expressed as an OKLCH hue (+ a few lightness / chroma knobs).
 * `src/index.css` turns those knobs into the full shadcn token set for both
 * light and dark mode, so a new theme only needs an entry here plus a matching
 * `[data-accent="…"]` block in the stylesheet.
 */

export type AccentId =
  | "emerald"
  | "blue"
  | "violet"
  | "rose"
  | "amber"
  | "cyan"
  | "graphite";

export interface AccentTheme {
  id: AccentId;
  name: string;
  description: string;
  /** OKLCH hue shared by the whole palette. */
  hue: number;
  /** Preview colours shown in the theme picker. */
  swatch: { light: string; dark: string };
}

export const accentThemes: AccentTheme[] = [
  {
    id: "emerald",
    name: "翠绿",
    description: "默认配色，清爽耐看",
    hue: 163,
    swatch: { light: "oklch(0.585 0.145 163)", dark: "oklch(0.72 0.16 163)" },
  },
  {
    id: "blue",
    name: "晴空",
    description: "冷静克制的蓝",
    hue: 255,
    swatch: { light: "oklch(0.585 0.16 255)", dark: "oklch(0.72 0.15 255)" },
  },
  {
    id: "violet",
    name: "鸢尾",
    description: "偏暖的紫色调",
    hue: 295,
    swatch: { light: "oklch(0.565 0.17 295)", dark: "oklch(0.72 0.16 295)" },
  },
  {
    id: "rose",
    name: "玫瑰",
    description: "鲜明但不刺眼",
    hue: 12,
    swatch: { light: "oklch(0.6 0.18 12)", dark: "oklch(0.72 0.16 12)" },
  },
  {
    id: "amber",
    name: "琥珀",
    description: "暖色高亮，深色前景",
    hue: 75,
    swatch: { light: "oklch(0.76 0.15 75)", dark: "oklch(0.78 0.15 75)" },
  },
  {
    id: "cyan",
    name: "青碧",
    description: "清爽的青色调",
    hue: 215,
    swatch: { light: "oklch(0.6 0.125 215)", dark: "oklch(0.74 0.125 215)" },
  },
  {
    id: "graphite",
    name: "石墨",
    description: "几乎无彩度的黑白",
    hue: 260,
    swatch: { light: "oklch(0.32 0.02 260)", dark: "oklch(0.86 0.015 260)" },
  },
];

export const accentIds = accentThemes.map((theme) => theme.id);

export function isAccentId(value: unknown): value is AccentId {
  return typeof value === "string" && accentIds.includes(value as AccentId);
}

export function accentById(id: AccentId): AccentTheme {
  return accentThemes.find((theme) => theme.id === id) ?? accentThemes[0];
}
