import { useSyncExternalStore } from 'react';
import { parseLaunchStatus, STATUS_CHANNEL, type LaunchStatus } from '../lib/launch-status';
let snapshot: LaunchStatus | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
export function requestLaunchStatus(doctor = false) {
  window.postMessage({ channel: STATUS_CHANNEL, type: doctor ? 'doctor-request' : 'status-request' }, window.location.origin);
}
function receive(e: MessageEvent){if(e.source!==window||e.origin!==window.location.origin)return;const next=parseLaunchStatus(e.data);if(next){snapshot=next;listeners.forEach(fn=>fn());}}
function subscribe(fn:()=>void){
  listeners.add(fn);
  if(listeners.size===1){window.addEventListener('message',receive);requestLaunchStatus();timer=setInterval(()=>{if(document.visibilityState==='visible'){if(snapshot&&Date.now()-snapshot.receivedAt>45000){snapshot=null;listeners.forEach(fn=>fn());}requestLaunchStatus();}},15000);}
  return ()=>{listeners.delete(fn);if(!listeners.size){window.removeEventListener('message',receive);clearInterval(timer);}};
}
export function useLaunchStatus(){return useSyncExternalStore(subscribe,()=>snapshot,()=>null);}
