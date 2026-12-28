import { t, tMessage } from '../lib/i18n';
import { AlertTriangle } from "lucide-react";
import { cn } from "../lib/utils";

export function Loader({ label, className = "py-10" }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-3 text-dim", className)} role="status">
      <div className="bl-loader" aria-hidden="true" />
      {label && <span className="font-display text-xs uppercase tracking-wide">{label}</span>}
      {!label && <span className="sr-only">{t("Loading…")}</span>}
    </div>
  );
}

export function ErrorBox({ error, className }: { error: unknown; className?: string }) {
  const msg = error instanceof Error ? tMessage(error.message) : typeof error === "string" ? error : t("Something went wrong");
  return (
    <div className={cn("panel flex items-start gap-3 p-4 text-sm", className)}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red" />
      <div>
        <div className="font-display text-xs uppercase text-red">{t("Request failed")}</div>
        <div className="text-dim">{msg}</div>
      </div>
    </div>
  );
}

export function Empty({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("px-4 py-10 text-center text-sm text-dim", className)}>{children}</div>;
}

export function PageHeader({ title, sub, right }: { title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="page-title">{title}</h1>
        {sub && <div className="mt-2 max-w-3xl text-sm text-dim"><span className="on-photo">{sub}</span></div>}
      </div>
      {right}
    </div>
  );
}

export function Panel({
  title,
  right,
  children,
  className,
  bodyClass,
}: {
  title?: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClass?: string;
}) {
  return (
    <section className={cn("panel", className)}>
      {title != null && (
        <header className="panel-head flex h-9 items-center justify-between gap-3 px-3">
          <span className="truncate">{title}</span>
          {right && <span className="flex items-center gap-2 normal-case">{right}</span>}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("px-4 py-3", className)}>
      <div className="stat-label">{label}</div>
      <div className="stat-value tabnum">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-dim">{sub}</div>}
    </div>
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-1", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} className={cn("chip", value === o.value && "on")} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Img({ src, alt, className }: { src: string | null | undefined; alt: string; className?: string }) {
  if (!src) return <div className={cn("bg-panel2", className)} />;
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={className}
      onError={(e) => {
        (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
      }}
    />
  );
}

export function SourceNote({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 text-[11px] uppercase tracking-wide text-dim font-display"><span className="on-photo">{children}</span></p>;
}
