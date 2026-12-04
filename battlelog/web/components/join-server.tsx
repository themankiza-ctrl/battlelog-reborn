import { Link } from 'wouter';
import type { ServerRow } from './server-bits';

import { bf4GameId, bf4ServerUrl } from '../../social/bf4-server';
import { BF4JoinLink } from './bf4-join-link';

export function JoinServer({ server }: { server: ServerRow }) {
  if (server.game !== 'bf4') return null;

  const gameId = bf4GameId(server.gameId);
  const battlelogUrl = bf4ServerUrl(server.id);
  if (gameId) {
    return (
      <div className="mt-3 space-y-2">
        <a className="btn-primary w-full justify-center" href={`bf4://${gameId}`}>Direct join (Windows)</a>
        <p className="text-xs text-dim">
          Requires the <a className="underline" href="https://github.com/cetteup/joinme.click-launcher/releases" target="_blank" rel="noopener noreferrer">joinme.click launcher</a>. It can restart a running BF4 game.
        </p>
        {battlelogUrl && <a className="text-xs underline" href={battlelogUrl} target="_blank" rel="noopener noreferrer" data-reborn-bf4-join>Join via Battlelog</a>}
      </div>
    );
  }

  if (!battlelogUrl) {
    return (
      <a className="btn w-full justify-center" href="https://battlelog.battlefield.com/bf4/servers/pc/" target="_blank" rel="noopener noreferrer">
        Find this server on Battlelog
      </a>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <BF4JoinLink id={server.id} label="Join via Battlelog" />
      <p className="text-xs text-dim">
        Confirm the join on Battlelog. <Link className="underline" to="/bf4/launcher#join-bridge">Bridge setup</Link>
      </p>
    </div>
  );
}
