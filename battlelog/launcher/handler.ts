import { env } from 'cloudflare:workers';
import { ZodError } from 'zod';
import { session } from '../auth/service';
import { LauncherError, LauncherService } from './service';
export async function launcher(request: Request) {
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', 'Vary': 'Cookie', 'Referrer-Policy': 'no-referrer' } });
    try {
        if (!env.DB)
            throw new Error('Database unavailable');
        const account = await session(env.DB, request.headers);
        if (!account)
            return json({ error: 'Sign in with your Reborn account through Com Center.' }, 401);
        const key = (env as unknown as {
            REBORN_LAUNCHER_SIGNING_KEY?: string;
        }).REBORN_LAUNCHER_SIGNING_KEY;
        const service = new LauncherService(env.DB, account, key, new URL(request.url).origin);
        if (request.method === 'GET')
            return json(await service.list());
        if (request.method !== 'POST')
            return json({ error: 'Method not allowed' }, 405);
        if (request.headers.get('origin') !== new URL(request.url).origin || !request.headers.get('content-type')?.startsWith('application/json'))
            return json({ error: 'Invalid request origin' }, 403);
        const body = await request.text();
        if (body.length > 4096)
            return json({ error: 'Request too large' }, 413);
        return json(await service.act(JSON.parse(body)));
    }
    catch (e) {
        if (e instanceof LauncherError)
            return json({ error: e.message }, e.status);
        if (e instanceof ZodError || e instanceof SyntaxError)
            return json({ error: 'Invalid launcher request.' }, 400);
        console.error('Launcher service failure', e instanceof Error ? e.name : 'unknown');
        return json({ error: 'Launcher service unavailable.' }, 503);
    }
}
