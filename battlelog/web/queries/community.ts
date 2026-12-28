import { useQuery } from '@tanstack/react-query';
import type { Game } from '../lib/games';

export type Member = {
    id: string;
    handle: string;
    game: Game;
    profiles: Record<Game, string>;
    online: boolean;
    unread?: number;
    incoming?: boolean;
};
export type State = {
    authenticated: boolean;
    me: Member | null;
    friends: Member[];
    requests: Member[];
    blocked: Member[];
};
export type Message = {
    seq: number;
    sender: string;
    recipient: string;
    body: string;
    created: number;
};
export async function api<T>(query = '', body?: unknown): Promise<T> {
    const r = await fetch('/api/community' + query, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json() as T & {
        error?: string;
    };
    if (!r.ok)
        throw new Error(data.error || 'Request failed.');
    return data;
}
export const polling = (ms: number) => () => document.visibilityState === 'visible' && navigator.onLine ? ms : false as const;
export function useCommunityState() { return useQuery({ queryKey: ['community'], queryFn: () => api<State>(), refetchInterval: query => (query.state.data as State|undefined)?.authenticated ? polling(15000)() : false, refetchOnWindowFocus: query => !!(query.state.data as State|undefined)?.authenticated, staleTime: 0, retry: 1 }); }
