import { env } from 'cloudflare:workers';
import { z, ZodError } from 'zod';
import { AuthError } from '../auth/service';
import { SteamAccounts, flowCookie } from './service';
const input=z.discriminatedUnion('action',[
  z.object({action:z.literal('begin'),mode:z.enum(['login','link'])}),
  z.object({action:z.literal('sync')}),z.object({action:z.literal('clear')}),
  z.object({action:z.literal('discover'),value:z.boolean()}),
  z.object({action:z.literal('unlink'),current:z.string().min(1).max(128)}),
]);
export async function steamAccount(request:Request){
  const url=new URL(request.url),callback=url.pathname==='/api/steam/callback';
  const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Cookie','Referrer-Policy':'no-referrer'});
  const json=(body:unknown,status=200)=>{headers.set('Content-Type','application/json');return new Response(JSON.stringify(body),{status,headers});};
  const redirect=(outcome:string)=>{headers.set('Location',url.origin+'/bf4/connections?steam='+encodeURIComponent(outcome));headers.append('Set-Cookie',flowCookie('',0));return new Response(null,{status:303,headers});};
  try{
    if(!env.DB)throw new Error('Database unavailable');
    const key=(env as {STEAM_WEB_API_KEY?:string}).STEAM_WEB_API_KEY;
    const service=new SteamAccounts(env.DB,key);
    if(callback){if(request.method!=='GET')return json({error:'Method not allowed'},405);const result=await service.complete(url,request.headers);headers.append('Set-Cookie',result.cookie);return redirect(result.linked?'linked':'signed_in');}
    if(request.method==='GET')return json(await service.status(request.headers));
    if(request.method!=='POST')return json({error:'Method not allowed'},405);
    if(request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Invalid request origin or content type'},403);
    const body=await request.text();if(body.length>2048)return json({error:'Request too large'},413);
    const data=input.parse(JSON.parse(body));
    if(data.action==='begin'){const result=await service.begin(request.headers,url.origin,data.mode);headers.append('Set-Cookie',result.cookie);return json({url:result.url});}
    if(data.action==='sync')return json(await service.sync(request.headers));
    if(data.action==='clear')return json(await service.clear(request.headers));
    if(data.action==='discover')return json(await service.discover(request.headers,data.value));
    const result=await service.unlink(request.headers,data.current);headers.append('Set-Cookie',result.cookie);return json({ok:true});
  }catch(error){
    if(callback)return redirect(error instanceof AuthError?error.message:'steam_unavailable');
    if(error instanceof AuthError)return json({error:error.message},error.status);
    if(error instanceof ZodError||error instanceof SyntaxError)return json({error:'Invalid account connection request.'},400);
    console.error('Steam connection failure',error instanceof Error?error.name:'unknown');
    return json({error:'Steam connection service unavailable. Please retry.'},503);
  }
}
