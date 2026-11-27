"use client";

import Link from "next/link";
import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { aiPrompt } from "../../lib/prompt";
import { encodeShare } from "../../lib/share";
import styles from "./ui.module.css";

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const cx = (...c: (string | number | false | null | undefined)[]) => c.filter((x) => typeof x === "string" && x).join(" ");

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function shareUrl(markdown: string): Promise<string> {
  return `${location.origin}${BASE_PATH}/play/#s=${await encodeShare(markdown)}`;
}

// ---------- Button ----------

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  variant?: Variant;
  size?: Size;
  /** Renders a link styled as a button. */
  href?: string;
  className?: string;
  /** Icon-only buttons still need a label for screen readers. */
  iconOnly?: boolean;
}

export function Button({ variant = "secondary", size = "md", href, className, iconOnly, children, ...rest }: ButtonProps) {
  const cls = cx(styles.btn, styles[variant], styles[size], iconOnly && styles.iconOnly, className);
  if (href) {
    return (
      <Link href={href} className={cls} aria-label={rest["aria-label"]} title={rest.title}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}

/** A key cap, e.g. <Kbd>Enter</Kbd>. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cx(styles.kbd, className)}>{children}</kbd>;
}

/** Text where [[Enter]] becomes a key cap. */
export function withKeys(text: string): ReactNode {
  return text.split(/\[\[(.+?)\]\]/).map((part, i) => (i % 2 ? <Kbd key={i}>{part}</Kbd> : part));
}

/** 0–3 stars. `pop` animates them in one after another (results screen). */
export function Stars({ n, size = 16, pop = false, label = true }: { n: number; size?: number; pop?: boolean; label?: boolean }) {
  return (
    <span
      className={cx(styles.stars, pop && styles.starsPop)}
      role={label ? "img" : undefined}
      aria-label={label ? `${n} of 3 stars` : undefined}
      aria-hidden={label ? undefined : true}
    >
      {[1, 2, 3].map((i) => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 16 16"
          className={cx(styles.star, i <= n && styles.starOn)}
          style={pop ? { animationDelay: `${120 + i * 160}ms` } : undefined}
          aria-hidden="true"
        >
          <path d={STAR_PATH} />
        </svg>
      ))}
    </span>
  );
}

const STAR_PATH = "M8 1.3l2 4.15 4.55.6-3.33 3.12.85 4.5L8 11.45l-4.07 2.22.85-4.5L1.45 6.05 6 5.45z";

// ---------- icons (16px, currentColor) ----------

function Svg({ children, size = 16, fill = false }: { children: ReactNode; size?: number; fill?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill={fill ? "currentColor" : "none"}
      stroke={fill ? "none" : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={styles.icon}
    >
      {children}
    </svg>
  );
}

type IconProps = { size?: number };

export const Icon = {
  Flame: ({ size }: IconProps) => (
    <Svg size={size} fill>
      <path d="M8.3 1.2c.4 2.3-.9 3.5-1.9 4.7C5.5 7 4.6 8.2 4.6 9.9A3.4 3.4 0 0 0 8 13.4a3.4 3.4 0 0 0 3.4-3.5c0-1.5-.7-2.6-1.5-3.4-.1 1-.6 1.7-1.3 2.1.5-2 0-4.7-.3-7.4z" />
    </Svg>
  ),
  Play: ({ size }: IconProps) => (
    <Svg size={size} fill>
      <path d="M5 3.2v9.6c0 .5.5.8.9.5l7-4.8a.6.6 0 0 0 0-1L5.9 2.7c-.4-.3-.9 0-.9.5z" />
    </Svg>
  ),
  Pause: ({ size }: IconProps) => (
    <Svg size={size} fill>
      <rect x="4" y="3" width="2.6" height="10" rx="0.8" />
      <rect x="9.4" y="3" width="2.6" height="10" rx="0.8" />
    </Svg>
  ),
  Restart: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M2.8 8a5.2 5.2 0 1 0 1.6-3.75" />
      <path d="M2.6 2.6v3h3" />
    </Svg>
  ),
  Plus: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M8 3v10M3 8h10" />
    </Svg>
  ),
  Close: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </Svg>
  ),
  Notes: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M3 4.5h10M3 8h10M3 11.5h6" />
    </Svg>
  ),
  Check: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M3 8.5l3.2 3L13 4.5" />
    </Svg>
  ),
  ArrowLeft: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M13 8H3M7 4L3 8l4 4" />
    </Svg>
  ),
  ArrowRight: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M3 8h10M9 4l4 4-4 4" />
    </Svg>
  ),
  Share: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M6.5 9.5l3-3M7.2 4.6l1.1-1.1a2.6 2.6 0 0 1 3.7 3.7l-1.1 1.1M8.8 11.4l-1.1 1.1A2.6 2.6 0 0 1 4 8.8l1.1-1.1" />
    </Svg>
  ),
  Edit: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M10.6 2.9l2.5 2.5-7.4 7.4-3.1.6.6-3.1z" />
    </Svg>
  ),
  Copy: ({ size }: IconProps) => (
    <Svg size={size}>
      <rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5" />
      <path d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H4.5A1.5 1.5 0 0 0 3 3v4.5A1.5 1.5 0 0 0 4.5 9H5" />
    </Svg>
  ),
  Trash: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" />
    </Svg>
  ),
  Trophy: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M5 2.5h6v3.2a3 3 0 0 1-6 0zM5 3.5H3.2a2 2 0 0 0 2 2.8M11 3.5h1.8a2 2 0 0 1-2 2.8M8 8.7v2.6M5.5 13.5h5" />
    </Svg>
  ),
  Lock: ({ size }: IconProps) => (
    <Svg size={size}>
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
      <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" />
    </Svg>
  ),
  Info: ({ size }: IconProps) => (
    <Svg size={size}>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 7.3v3.7M8 5h.01" />
    </Svg>
  ),
  Alert: ({ size }: IconProps) => (
    <Svg size={size}>
      <path d="M8 2.2l6 10.6H2z" />
      <path d="M8 6.6v2.8M8 11h.01" />
    </Svg>
  ),
};

// ---------- text ----------

/** Text with paragraphs (blank-line separated) and `inline code`. */
export function Prose({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cx(styles.prose, className)}>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i}>
          {para.split(/(`[^`]+`)/).map((part, j) =>
            part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
              <code key={j} className={styles.inlineCode}>
                {part.slice(1, -1)}
              </code>
            ) : (
              part
            ),
          )}
        </p>
      ))}
    </div>
  );
}

/** Language / concept chips. */
export function Tags({ items }: { items: string[] }) {
  return (
    <div className={styles.tags}>
      {items.filter(Boolean).map((t, i) => (
        <span key={t} className={cx(styles.tag, i === 0 && styles.tagLang)}>
          {t}
        </span>
      ))}
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.pageHead}>
      <div>
        <h1 className={styles.pageTitle}>{title}</h1>
        {sub && <p className={styles.pageSub}>{sub}</p>}
      </div>
      {children && <div className={styles.pageActions}>{children}</div>}
    </div>
  );
}

export function SectionHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.sectionHead}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {note && <span className={styles.sectionNote}>{note}</span>}
      {children && <div className={styles.sectionActions}>{children}</div>}
    </div>
  );
}

/** Info / warning strip. */
export function Notice({ tone = "info", children, action }: { tone?: "info" | "warn"; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={cx(styles.notice, tone === "warn" && styles.noticeWarn)} role={tone === "warn" ? "alert" : undefined}>
      {tone === "warn" ? <Icon.Alert /> : <Icon.Info />}
      <div className={styles.noticeText}>{children}</div>
      {action}
    </div>
  );
}

export function Loading({ text = "Loading…" }: { text?: string }) {
  return <p className={styles.loading}>{text}</p>;
}

// ---------- copy / share ----------

/** Button that copies something, then confirms for 2 s. Falls back to a prompt dialog. */
export function CopyButton({
  label,
  doneLabel = "Copied",
  getText,
  icon,
  variant = "secondary",
  size = "md",
  iconOnly = false,
}: {
  label: string;
  doneLabel?: string;
  getText: () => string | Promise<string>;
  icon?: ReactNode;
  variant?: Variant;
  size?: Size;
  iconOnly?: boolean;
}) {
  const [done, setDone] = useState(false);
  async function onClick() {
    const text = await getText();
    if (await copyText(text)) {
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } else {
      window.prompt("Copy this:", text);
    }
  }
  return (
    <Button
      variant={variant}
      size={size}
      onClick={onClick}
      iconOnly={iconOnly && !done}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      className={done ? styles.copied : undefined}
    >
      {done ? <Icon.Check /> : icon}
      {(!iconOnly || done) && <span aria-live="polite">{done ? doneLabel : label}</span>}
    </Button>
  );
}

export function CopyPromptButton({ comments }: { comments: boolean }) {
  return (
    <CopyButton
      label="Copy the AI prompt"
      doneLabel="Copied. Paste it into your AI"
      getText={() => aiPrompt({ comments })}
      icon={<Icon.Copy />}
    />
  );
}

export function ShareButton({ markdown, size = "sm", iconOnly = false }: { markdown: string; size?: Size; iconOnly?: boolean }) {
  return (
    <CopyButton
      label="Share link"
      doneLabel="Link copied"
      getText={() => shareUrl(markdown)}
      icon={<Icon.Share />}
      variant="ghost"
      size={size}
      iconOnly={iconOnly}
    />
  );
}

export function PromptDetails({ comments }: { comments: boolean }) {
  return (
    <details className={styles.details}>
      <summary>See the prompt</summary>
      <pre className={styles.promptText}>{aiPrompt({ comments })}</pre>
    </details>
  );
}

/** Collapsible section with the shared look. */
export function Details({ summary, children, className }: { summary: ReactNode; children: ReactNode; className?: string }) {
  return (
    <details className={cx(styles.details, className)}>
      <summary>{summary}</summary>
      <div className={styles.detailsBody}>{children}</div>
    </details>
  );
}

/** On/off switch with a visible label. */
export function Toggle({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className={styles.toggle}>
      <input type="checkbox" role="switch" checked={checked} onChange={onChange} className={styles.toggleInput} />
      <span className={styles.toggleTrack} aria-hidden="true" />
      {children}
    </label>
  );
}

export { cx };
