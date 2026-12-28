import { promisify } from "node:util";
import { brotliCompress, gzip } from "node:zlib";
import type { WeaponFile } from "../../web/lib/weapons";
import type { Game } from "../../web/lib/games";
import versions from "../../generated/weapon-versions.json";
import bf4 from "../../../public/data/weapons-bf4.json";
import bf1 from "../../../public/data/weapons-bf1.json";
import bf6 from "../../../public/data/weapons-bf6.json";
import { acceptedEncoding, type Encoding } from "../lib/encoding";

const files = { bf4, bf1, bf6 } as unknown as Record<Game, WeaponFile>;
const compress = { br: promisify(brotliCompress), gzip: promisify(gzip) };
const bodies = new Map<string, Promise<Uint8Array>>();

function encodedWeapon(game: Game, id: string, encoding: Encoding | null): Promise<Uint8Array> | null {
  const key = `${game}/${id}/${encoding}`;
  const cached = bodies.get(key);
  if (cached) return cached;
  const weapon = files[game].weapons.find((row) => row.id === id);
  if (!weapon) return null;
  const json = Buffer.from(JSON.stringify(weapon));
  const body: Promise<Uint8Array> = encoding ? compress[encoding](json) : Promise.resolve(json);
  bodies.set(key, body);
  return body;
}

/** GET /api/weapons/<game>/<id>. Pages add ?v=<dataset version>, so a matching reply never expires. */
export async function weaponDetail(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const match = /^\/api\/weapons\/(bf4|bf1|bf6)\/([a-z0-9._-]{1,120})$/i.exec(url.pathname);
  const game = match?.[1] as Game;
  const encoding = acceptedEncoding(request.headers.get("accept-encoding"));
  const pending = match && encodedWeapon(game, match[2], encoding);
  if (!pending) return Response.json({ error: "Weapon not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });

  const version = versions[game];
  const etag = `"${version}${encoding ? "-" + encoding : ""}"`;
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": url.searchParams.get("v") === version ? "public, max-age=31536000, immutable" : "no-cache",
    ETag: etag,
    Vary: "Accept-Encoding",
  });
  if (encoding) headers.set("Content-Encoding", encoding);
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  const body = await pending;
  headers.set("Content-Length", String(body.byteLength));
  return new Response(request.method === "HEAD" ? null : (body as BodyInit), { headers });
}
