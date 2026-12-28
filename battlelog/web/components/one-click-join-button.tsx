import { t, tMessage } from '../lib/i18n';
import { useOneClickJoin } from '../lib/one-click-join';
import { openBridge, rememberPC, rememberServer } from '../lib/launcher';

export function OneClickJoinButton({gameId, serverId}: {gameId: string; serverId: string}) {
  const join = useOneClickJoin(gameId);
  return <div className="mt-3 space-y-2">
    {join.devices.length > 1 && <select aria-label={t("Gaming PC")} className="bl-input w-full" value={join.pc}
      onChange={event => { join.setPc(event.target.value); rememberPC(event.target.value); }}>
      <option value="">{t("Choose this PC")}</option>
      {join.devices.map(device => <option key={device.id} value={device.id}>{device.name}</option>)}
    </select>}
    <button type="button" className="btn-primary w-full justify-center" disabled={join.status === 'preparing'}
      onClick={() => void join.joinServer()}>
      {join.status === 'preparing' ? t("Preparing…") : join.status === 'error' ? t("Try again") : t("Join server")}
    </button>
    {join.message && <p role="status" className="on-photo w-fit text-xs">{tMessage(join.message)}</p>}
    {join.ticket && <button className="on-photo text-xs underline" onClick={() => openBridge(join.ticket!.protocolUri)}>{t("Open Bridge again")}</button>}
    <a className="on-photo text-xs underline" href={'/bf4/launcher?server=' + encodeURIComponent(serverId)}
      onClick={() => rememberServer(serverId)}>{t("Set up this PC")}</a>
  </div>;
}
