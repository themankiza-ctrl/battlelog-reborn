const battlelog = 'https://battlelog.battlefield.com';
const guid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const serverId = new RegExp('^' + guid + '$', 'i');
const serverPath = new RegExp('^/bf4/servers/show/pc/(' + guid + ')(?:/|$)', 'i');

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
