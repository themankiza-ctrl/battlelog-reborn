import { identity } from '../auth/service';
import { env } from 'cloudflare:workers';
import { ZodError } from 'zod';
import { Community, SocialError } from './service';
export async function community(request: Request) {
    const headers = { 'Cache-Control': 'private, no-store', 'Vary': 'Cookie', 'Content-Type': 'application/json' };
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
    try {
        if (!env.DB)
            throw new Error("Database unavailable");
        const authId = await identity(env.DB, request.headers);
        if (!authId)
            return request.method === 'GET' ? json({ authenticated: false, me: null, friends: [], requests: [], blocked: [] }) : json({ error: 'Sign in to continue.' }, 401);
        const service = new Community(env.DB, authId);
        if (request.method === 'GET')
            return json(await service.read(new URL(request.url)));
        if (request.method !== 'POST')
            return json({ error: 'Method not allowed' }, 405);
        if (request.headers.get('origin') !== new URL(request.url).origin || !request.headers.get('content-type')?.startsWith('application/json'))
            return json({ error: 'Invalid request origin or content type.' }, 403);
        const body = await request.text();
        if (body.length > 12000)
            return json({ error: 'Request too large.' }, 413);
        return json(await service.mutate(JSON.parse(body)));
    }
    catch (e) {
        if (e instanceof SocialError)
            return json({ error: e.message }, e.status);
        if (e instanceof ZodError || e instanceof SyntaxError)
            return json({ error: 'Invalid input.' }, 400);
        console.error('Community request failed', e);
        return json({ error: 'Community service unavailable. Please retry.' }, 503);
    }
}
