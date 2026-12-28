import { t } from '../lib/i18n';
import { bf4GameId } from '../../social/bf4-server';
import { OneClickJoinButton } from './one-click-join-button';
import type { ServerRow } from './server-bits';

export function JoinServer({server}: {server: ServerRow}) {
  if (server.game !== 'bf4') return null;
  const gameId = bf4GameId(server.gameId);
  return gameId ? <OneClickJoinButton key={gameId} gameId={gameId} serverId={server.id} /> :
    <p className="on-photo mt-3 w-fit text-xs text-dim">{t("Direct join unavailable for this server.")}</p>;
}
