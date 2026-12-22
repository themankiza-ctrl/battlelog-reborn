import { launcher } from './handler';
import { z } from 'zod';

const input = z.object({
  game: z.literal('bf4'),
  gameId: z.string().regex(/^[1-9][0-9]{0,19}$/).refine(id => id.length < 20 || id <= '18446744073709551615'),
  device: z.string().uuid(),
  role: z.literal('soldier').optional(),
}).strict();

export async function oneClickJoin(request: Request) {
  if (request.method !== 'POST') return Response.json({error: 'Method not allowed'}, {status: 405});
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return Response.json({error: 'Expected JSON'}, {status: 400});
  }
  const body = await request.text();
  if (body.length > 4096) return Response.json({error: 'Request too large'}, {status: 413});
  let data: z.infer<typeof input>;
  try { data = input.parse(JSON.parse(body)); }
  catch { return Response.json({error: 'A paired PC and exact BF4 game ID are required.'}, {status: 400}); }
  const response = await launcher(new Request(request.url, {
    method: 'POST', headers: request.headers,
    body: JSON.stringify({action: 'direct-join', device: data.device, game: data.game, gameId: data.gameId}),
  }));
  if (!response.ok) return response;
  const ticket = await response.json() as {url: string; expires: number};
  return Response.json({ok: true, protocolUri: ticket.url.replace('reborn://', 'bfreborn://'), expires: ticket.expires}, {
    headers: {'Cache-Control': 'private, no-store', 'Vary': 'Cookie', 'Referrer-Policy': 'no-referrer'},
  });
}
