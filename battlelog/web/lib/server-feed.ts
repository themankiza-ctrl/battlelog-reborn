import type { BF6FeedMeta } from "../../api/lib/bf6-feed";
import type { ServerRow } from "../../api/lib/normalize";

export const BF6_SNAPSHOT_LIFETIME = 5 * 60_000;

/** A lost Reborn connection must not leave cached provider data labeled fresh. */
export function bf6FeedView(feed: BF6FeedMeta | null | undefined, transportFailed: boolean, now: number): {
  feed: BF6FeedMeta | null | undefined;
  expired: boolean;
} {
  const expired = feed?.fetchedAt != null && now - feed.fetchedAt >= BF6_SNAPSHOT_LIFETIME;
  if (expired) return { expired: true, feed: {
    ...feed!, state: "unavailable", message: "This BF6 snapshot has expired. Refresh to load current server data.",
  } };
  if (!transportFailed) return { feed, expired: false };
  return { expired: false, feed: {
    provider: feed?.provider ?? "GameTools", coverage: "portal",
    fetchedAt: feed?.fetchedAt ?? null, retryAt: feed?.retryAt ?? null,
    errorCode: feed?.errorCode ?? "NETWORK_ERROR",
    state: feed?.fetchedAt != null && feed.state !== "unavailable" ? "stale" : "unavailable",
    message: "Reborn could not refresh the BF6 feed. Previously received data may be stale.",
  } };
}

/** Live summaries refresh counters; ID-only favourite summaries defer to details. */
export function resolveServerRow(summary: ServerRow, details: ServerRow | undefined): ServerRow {
  if (!details || details.id !== summary.id || details.game !== summary.game) return summary;
  if (summary.isPlaceholder) return details;
  if (summary.game === "bf6") return { ...details, ...summary, image: summary.image ?? details.image };
  const gameId = summary.gameId ?? details.gameId;
  return { ...summary, ...details, gameId, thumb: summary.thumb, image: details.image ?? summary.image };
}
