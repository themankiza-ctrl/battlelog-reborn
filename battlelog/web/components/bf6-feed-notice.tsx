import { t, dateLocale, tMessage } from '../lib/i18n';
import type { BF6FeedMeta } from "../../api/lib/bf6-feed";

export function BF6FeedNotice({ feed, fetching, automatic, paused, onAutomaticChange }: {
  feed: BF6FeedMeta | null | undefined;
  fetching: boolean;
  automatic: boolean;
  paused: boolean;
  onAutomaticChange: (value: boolean) => void;
}) {
  const label = feed?.state === "stale" ? t("Last successful snapshot")
    : feed?.state === "unavailable" ? t("Live feed unavailable")
    : feed?.fetchedAt != null ? t("Live feed snapshot") : t("Connecting to live feed");
  return <section className="panel mb-3 p-3 text-xs" aria-label={t("BF6 live feed status")}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-sm uppercase">{t("BF6 Portal server browser")}</h2>
        <p className="mt-1 text-dim">{t("{0} · reported Portal servers · coverage may be incomplete.", feed?.provider ?? t("GameTools"))}</p>
      </div>
      <label className="flex shrink-0 items-center gap-2 text-dim">
        <input type="checkbox" checked={automatic} onChange={e => onAutomaticChange(e.target.checked)} className="accent-[var(--bl-accent)]" />
        {t("Auto-refresh · 60 s")}
      </label>
    </div>
    <div role="status" className="mt-3 border-t border-line pt-2 text-dim">
      <strong className={feed?.state === "fresh" ? "text-accent" : "text-ink"}>{label}</strong>
      {fetching && <span>{" "}{t("· updating…")}</span>}
      {feed?.fetchedAt != null && <span>{" "}{t("· received {0}", new Date(feed.fetchedAt).toLocaleString(dateLocale))}</span>}
      {feed?.message && <p className="mt-1">{tMessage(feed.message)}</p>}
      {feed?.retryAt != null && feed.errorCode && <p className="mt-1">{t("{0}next retry after {1}", feed.circuitOpen ? t("Feed circuit cooldown active · ") : "", new Date(feed.retryAt).toLocaleTimeString(dateLocale))}</p>}
      {automatic && paused && feed && <p className="mt-1">{feed.errorCode === "ACCESS_DENIED" ? t("Automatic refresh is paused while the provider denies access.") : t("Automatic refresh is paused until a successful manual refresh.")}</p>}
    </div>
    <p className="mt-2 text-[11px] text-dim">{t("Up to 250 reported servers. Player counts may be delayed upstream. Region is shown because this feed cannot measure your PC’s ping.")}</p>
  </section>;
}
