import type { Reading, WeaponReading } from './service';

export const weaponKey=(weapon:Pick<WeaponReading,'name'|'type'>)=>JSON.stringify([weapon.type.trim().toLowerCase(),weapon.name.trim().toLowerCase()]);
export function counterChange(before:number|null,after:number|null):number|null {
  return before == null || after == null || !Number.isFinite(before) || !Number.isFinite(after) || before < 0 || after < before ? null : after-before;
}
export function weaponChanges(before:Reading,after:Reading){
  if(before.personaId!==after.personaId || before.game!==after.game)return [];
  const old=new Map(before.weapons.map(w=>[weaponKey(w),w]));
  return after.weapons.flatMap(w=>{const previous=old.get(weaponKey(w));const kills=previous?counterChange(previous.kills,w.kills):null;return kills==null?[]:[{name:w.name,type:w.type,kills}];}).sort((a,b)=>b.kills-a.kills);
}
export function sessionReport(before:Reading,after:Reading){
  if(before.personaId!==after.personaId || before.game!==after.game)return null;
  return {kills:counterChange(before.kills,after.kills),deaths:counterChange(before.deaths,after.deaths),score:counterChange(before.score,after.score),weapons:weaponChanges(before,after)};
}
export function weaponSuggestions(weapons:WeaponReading[]){
  return weapons.filter(w=>w.kills!=null&&w.kills>=50&&w.kpm!=null&&w.kpm>0).sort((a,b)=>b.kpm!-a.kpm!).slice(0,3);
}
export function milestones(weapons:WeaponReading[]){
  return weapons.flatMap(w=>{if(w.kills==null)return [];const achieved=[500,1000,5000].filter(n=>w.kills!>=n).at(-1);const next=[500,1000,5000].find(n=>w.kills!<n);return achieved||next?[{name:w.name,type:w.type,kills:w.kills,achieved:achieved??null,next:next??null}]:[];}).sort((a,b)=>b.kills-a.kills);
}
type Translate=(text:string,...values:(string|number)[])=>string;
const fillText:Translate=(text,...values)=>text.replace(/\{(\d)\}/g,(_,i)=>String(values[Number(i)]));
export function coachAnswer(question:string,current:Reading,previous:Reading|null,t:Translate=fillText):string {
  const q=question.toLowerCase();const top=weaponSuggestions(current.weapons);const report=previous?sessionReport(previous,current):null;
  if(/best|najbolj|preporu|recommend/.test(q))return top.length?t("{0} has the highest reported lifetime KPM ({1}) among weapons with at least 50 recorded kills. This is a starting point, not proof it fits your play style.",top[0].name,top[0].kpm!.toFixed(2)):t("There is not enough comparable weapon data. At least 50 recorded kills and a reported KPM are needed.");
  if(/week|nedelj|napred|progress|session|sesij|kill/.test(q))return report?.kills!=null?t("Your recorded kills increased by {0} between the selected snapshots. These are cumulative counter differences and may include multiple matches or delayed updates.",report.kills):t("A previous valid snapshot of this soldier is needed to calculate a change.");
  if(/weapon|oruz|oruž|gun/.test(q)){const w=current.weapons.filter(x=>x.kills!=null).sort((a,b)=>b.kills!-a.kills!)[0];return w?t("{0} has {1} reported lifetime kills. This is based on available provider data.",w.name,w.kills!):t("The provider did not return usable weapon kill counts.");}
  return t("Try: “Which weapon is best?”, “What is my progress?” or “Which weapon do I use most?” This coach uses rules and your recorded data, not a language model.");
}
