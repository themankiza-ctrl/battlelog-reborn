import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { ORPCError } from '@orpc/server';
import { base } from '../__core/app';
import { db } from '../database';
import { favorites as fav } from '../database/schema';
import { identity } from '../../auth/service';
import { env } from 'cloudflare:workers';
const clientId = z.string().min(8).max(64);
export const favorites = {
    list: base.input(z.object({ clientId })).handler(async ({ context }) => {
        const user = env.DB ? await identity(env.DB, context.headers) : null;
        return user ? db.select().from(fav).where(eq(fav.clientId, 'account:' + user)).orderBy(desc(fav.createdAt)) : [];
    }),
    toggle: base.input(z.object({ clientId, game: z.enum(['bf4', 'bf1', 'bf6']), serverId: z.string().min(1).max(80), name: z.string().max(200) })).handler(async ({ input, context }) => {
        const user = env.DB ? await identity(env.DB, context.headers) : null;
        if (!user)
            throw new ORPCError('UNAUTHORIZED', { message: 'Sign in through Com Center to save favourites.' });
        const owner = 'account:' + user;
        const id = `${owner}:${input.game}:${input.serverId}`;
        const [existing] = await db.select().from(fav).where(and(eq(fav.clientId, owner), eq(fav.game, input.game), eq(fav.serverId, input.serverId)));
        if (existing) {
            await db.delete(fav).where(eq(fav.id, existing.id));
            return { favorite: false };
        }
        await db.insert(fav).values({ ...input, id, clientId: owner }).onConflictDoNothing();
        return { favorite: true };
    }),
};
