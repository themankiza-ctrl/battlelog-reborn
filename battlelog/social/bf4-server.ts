const battlelog = 'https://battlelog.battlefield.com';
const guid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const serverId = new RegExp('^' + guid + '$', 'i');
const serverPath = new RegExp('^/bf4/servers/show/pc/(' + guid + ')(?:/|$)', 'i');

/** Windows launchers expect the decimal game instance ID, which can exceed JS integer precision. */
export function bf4GameId(value: unknown): string | undefined {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  if (typeof id !== 'string' || !/^[1-9][0-9]{0,19}$/.test(id)) return undefined;
  return id.length < 20 || id <= '18446744073709551615' ? id : undefined;
}

export function bf4ServerUrl(id: string) {
  return serverId.test(id) ? battlelog + '/bf4/servers/show/pc/' + id.toLowerCase() + '/' : null;
}

export function parseBf4ServerUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.origin === battlelog && !url.username && !url.password) {
      return serverPath.exec(url.pathname)?.[1]?.toLowerCase() ?? null;
    }
  } catch {
    return null;
  }
  return null;
}
