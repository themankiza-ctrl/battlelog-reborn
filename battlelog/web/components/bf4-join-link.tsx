import { bf4ServerUrl } from '../../social/bf4-server';

export function BF4JoinLink({ id, label = 'Join server' }: { id: string; label?: string }) {
  const href = bf4ServerUrl(id);
  if (!href) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a className="btn-primary" href={href} target="_blank" rel="noopener noreferrer" data-reborn-bf4-join>
        {label}
      </a>
      <a className="text-xs underline" href={href} target="_blank" rel="noopener noreferrer">
        Open in Battlelog
      </a>
    </div>
  );
}
