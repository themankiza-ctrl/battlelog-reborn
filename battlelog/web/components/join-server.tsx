import { Link } from 'wouter';
import type { ServerRow } from './server-bits';

import { bf4ServerUrl } from '../../social/bf4-server';
import { BF4JoinLink } from './bf4-join-link';

export function JoinServer({ server }: { server: ServerRow }) {
  if (server.game !== 'bf4') return null;

  if (!bf4ServerUrl(server.id)) {
    return (
      <a className="btn w-full justify-center" href="https://battlelog.battlefield.com/bf4/servers/pc/" target="_blank" rel="noopener noreferrer">
        Find this server on Battlelog
      </a>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <BF4JoinLink id={server.id} />
      <p className="text-xs text-dim">
        Confirm the join on Battlelog. <Link className="underline" to="/bf4/launcher#join-bridge">Bridge setup</Link>
      </p>
    </div>
  );
}
