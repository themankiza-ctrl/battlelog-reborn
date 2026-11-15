import { env } from 'cloudflare:workers';
import { ZodError } from 'zod';
import { Accounts, AuthError } from './service';
export async function authentication(request: Request) {
    const headers = new Headers({ 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json', 'Vary': 'Cookie' });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
    try {
        if (!env.DB)
            throw new Error('Database unavailable');
        const accounts = new Accounts(env.DB);
        if (request.method === 'GET')
            return json(await accounts.status(request.headers));
        if (request.method !== 'POST')
            return json({ error: 'Method not allowed' }, 405);
        if (request.headers.get('origin') !== new URL(request.url).origin || !request.headers.get('content-type')?.startsWith('application/json'))
            return json({ error: 'Invalid request origin or content type' }, 403);
        const text = await request.text();
        if (text.length > 4096)
            return json({ error: 'Request too large' }, 413);
        const result = await accounts.act(JSON.parse(text), request.headers);
        headers.set('Set-Cookie', result.cookie);
        return json(result.body);
    }
    catch (e) {
        if (e instanceof AuthError)
            return json({ error: e.message }, e.status);
        if (e instanceof ZodError || e instanceof SyntaxError)
            return json({ error: 'Check your input. Login: 3–32 lowercase letters, numbers or underscores. New passwords: 12–128 characters.' }, 400);
        console.error('Reborn auth failure', e instanceof Error ? e.name : 'unknown');
        return json({ error: 'Account service unavailable. Please retry.' }, 503);
    }
}
