import { t } from './i18n';
export function downloadAnalystCard(title:string,subtitle:string,lines:string[],filename='Reborn-Combat-Report.png'){
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image export unavailable.');
 ctx.fillStyle='#0b121b';ctx.fillRect(0,0,1200,630);ctx.fillStyle='#ff8700';ctx.fillRect(0,0,14,630);ctx.font='bold 22px sans-serif';ctx.fillText('BATTLELOG REBORN / COMBAT ANALYST',60,65);
 ctx.fillStyle='#fff';ctx.font='bold 44px sans-serif';ctx.fillText(title.slice(0,65),60,145,1080);ctx.fillStyle='#a8b7c5';ctx.font='20px sans-serif';ctx.fillText(subtitle.slice(0,120),60,195,1080);
 ctx.fillStyle='#fff';ctx.font='27px sans-serif';lines.slice(0,6).forEach((line,i)=>ctx.fillText(line.slice(0,100),60,275+i*47,1080));ctx.fillStyle='#94a5b5';ctx.font='16px sans-serif';ctx.fillText(t("Recorded snapshots · upstream data may be delayed · Reborn community tool"),60,595);
 const link=document.createElement('a');link.href=canvas.toDataURL('image/png');link.download=filename;link.click();
}
