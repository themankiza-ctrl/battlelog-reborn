import { t, tMessage } from '../lib/i18n';
import { useState } from 'react';
export async function steamRequest<T=unknown>(body?:unknown){
  const response=await fetch('/api/steam',{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
  const data=await response.json() as T & {error?:string};if(!response.ok)throw new Error(data.error||t("Steam request failed."));return data;
}
export function SteamSignIn({link=false}:{link?:boolean}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function start(){setBusy(true);setError('');try{const data=await steamRequest<{url:string}>({action:'begin',mode:link?'link':'login'});const url=new URL(data.url);if(url.origin!=='https://steamcommunity.com'||url.pathname!=='/openid/login')throw new Error(t("Invalid Steam sign-in destination."));window.location.assign(url.href);}catch(e){setError(tMessage((e as Error).message));setBusy(false);}}
  return <div className="space-y-2"><button type="button" className="btn w-full justify-center !bg-[#1b3549] !text-white !border-[#3d667d]" disabled={busy} onClick={start}>{busy?t("Opening Steam…"):link?t("Connect Steam account"):t("Continue with Steam")}</button>{error&&<p role="alert" className="text-xs text-orange-300">{error}</p>}<p className="text-[10px] text-dim">{t("You’ll sign in at steamcommunity.com. Your Steam password stays with Steam.")}</p></div>;
}
