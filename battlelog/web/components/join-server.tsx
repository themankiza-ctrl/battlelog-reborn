import { Link } from 'wouter';
import type { ServerRow } from './server-bits';

const battlelog = 'https://battlelog.battlefield.com';
const guid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function JoinServer({ server }: { server: ServerRow }) {
  if (server.game !== 'bf4') return null;

  if (!guid.test(server.id)) {
    return (
      <a className="btn w-full justify-center" href={battlelog + '/bf4/servers/pc/'} target="_blank" rel="noopener noreferrer">
        Find this server on Battlelog
      </a>
    );
  }

  const href = battlelog + '/bf4/servers/show/pc/' + server.id.toLowerCase() + '/';
  return (
    <div className="mt-3 space-y-2">
      <a className="btn-primary w-full justify-center" href={href} target="_blank" rel="noopener noreferrer" data-reborn-bf4-join>
        Join server
      </a>
      <p className="text-xs text-dim">
        Confirm the join on Battlelog. <Link className="underline" to="/bf4/launcher#join-bridge">Bridge setup</Link>
      </p>
    </div>
  );
}
