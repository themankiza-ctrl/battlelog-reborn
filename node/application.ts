import goBridgeManifest from '../public/downloads/bridge-manifest.json';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat,readFile } from 'node:fs/promises';
import { resolve,extname,sep,join } from 'node:path';
import { Readable } from 'node:stream';
import { isIP } from 'node:net';
import { config,database } from '../runtime/env.mjs';
import { createBridgeHandler } from '../runtime/installer.mjs';
import { createDownloads } from '../runtime/downloads.mjs';
import { authentication } from '../battlelog/auth/handler';
import { community } from '../battlelog/social/handler';
import { oneClickJoin } from '../battlelog/launcher/join-ticket';
import { launcher } from '../battlelog/launcher/handler';
import { steamAccount } from '../battlelog/steam/handler';
import api from '../battlelog/api';
import { weaponDetail } from '../battlelog/api/routes/weapons';
import { acceptedEncoding } from '../battlelog/api/lib/encoding';
import { getUpstreamMetrics } from '../battlelog/api/lib/http';
import { version } from '../package.json';
import { version as bridgeVersion } from '../launcher/bridge/manifest.json';
import { createRotatingLogger } from './logger';

const logger = createRotatingLogger(process.env.REBORN_LOG_DIR || join(config.dataDir, 'logs'));
const startedAt = Date.now();
const downloads=createDownloads(config);
const bridgeResponse = createBridgeHandler(config, goBridgeManifest);
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.ico':'image/x-icon','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.zip':'application/zip','.txt':'text/plain; charset=utf-8'};
function json(body:unknown,status=200){return Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});}

export function requestHeaders(incoming:any) {
  const headers=new Headers();
  for(const [name,value] of Object.entries(incoming.headers)){
    if(value===undefined||/^(?:oai-|cf-|x-forwarded-|forwarded$|host$|connection$|transfer-encoding$)/i.test(name))continue;
    for(const x of Array.isArray(value)?value:[value])headers.append(name,String(x));
  }
  let address=incoming.socket.remoteAddress||'unknown';
  if(config.trustProxy){
    const forwarded=String(incoming.headers['x-forwarded-for']||'').split(',').map(x=>x.trim()).filter(Boolean);
    const last=forwarded.at(-1);if(last&&isIP(last))address=last;
  }
  headers.set('cf-connecting-ip',address);
  return headers;
}

async function staticResponse(request:Request,url:URL) {
  if(!['GET','HEAD'].includes(request.method))return json({error:'Method not allowed'},405);
  let path:string;try{path=decodeURIComponent(url.pathname);}catch{return json({error:'Invalid path'},400);}
  if(path.includes('\0')||path.includes('\\')||path.split('/').some(p=>p.startsWith('.')))return json({error:'Not found'},404);
  const file=resolve(config.publicDir,'.'+path);
  if(file!==config.publicDir&&!file.startsWith(config.publicDir+sep))return json({error:'Not found'},404);
  let info;try{info=await stat(file);}catch{}
  if(!info?.isFile()){
    if(path==='/'||/^\/bf(?:4|1|6)(?:\/.*)?$/.test(path)){
      const html=await readFile(resolve(config.publicDir,'index.html'));
      return new Response(request.method==='HEAD'?null:html,{headers:{'Content-Type':mime['.html'],'Cache-Control':'no-cache'}});
    }
    return json({error:'Not found'},404);
  }
  const headers=new Headers({'Content-Type':mime[extname(file).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','Content-Length':String(info.size),'Cache-Control':path.startsWith('/assets/')?'public, max-age=31536000, immutable':path.endsWith('.html')?'no-cache':'public, max-age=3600'});
  let source=file;
  if(extname(file)==='.json'){
    headers.set('Vary','Accept-Encoding');
    const encoding=request.headers.has('range')?null:acceptedEncoding(request.headers.get('accept-encoding'));
    const packed=encoding&&file+(encoding==='br'?'.br':'.gz');
    const packedInfo=packed?await stat(packed).catch(()=>null):null;
    if(packed&&packedInfo){source=packed;info=packedInfo;headers.set('Content-Encoding',encoding!);headers.set('Content-Length',String(info.size));}
  }
  const etag='"'+info.size.toString(16)+'-'+Math.trunc(info.mtimeMs).toString(16)+'"';headers.set('ETag',etag);
  if(request.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers});
  let start=0,end=info.size-1,status=200;
  const range=request.headers.get('range');
  if(range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':`bytes */${info.size}`}});
    if(!match[1]){start=Math.max(0,info.size-Number(match[2]));}else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=info.size)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${info.size}`}});
    status=206;headers.set('Content-Range',`bytes ${start}-${end}/${info.size}`);headers.set('Content-Length',String(end-start+1));
  }
  return new Response(request.method==='HEAD'?null:Readable.toWeb(createReadStream(source,{start,end})) as any,{status,headers});
}

export async function dispatch(request:Request) {
  const url=new URL(request.url),path=url.pathname;
  const bridge = bridgeResponse(request,url);
  if(bridge)return bridge;
  if(downloads.has(path)&&['GET','HEAD'].includes(request.method)){
    const body=downloads.get(path)!;
    return new Response(request.method==='HEAD'?null:body,{headers:{'Content-Type':path.endsWith('.exe')?'application/octet-stream':'application/zip','Content-Length':String(body.length),'Content-Disposition':`attachment; filename="${path.split('/').pop()}"`,'Cache-Control':'no-store'}});
  }
  if(!path.startsWith('/api/'))return staticResponse(request,url);
  if(!['GET','POST','HEAD'].includes(request.method))return json({error:'Method not allowed'},405);
  if(path.startsWith('/api/rpc/')&&request.method!=='POST')return new Response('Use POST',{status:405,headers:{Allow:'POST'}});
  if(request.method==='POST'&&request.headers.get('origin')!==config.origin)return json({error:'Invalid request origin'},403);
  if(path==='/api/health'&&request.method==='GET')return json({status:'ok',version,bridgeVersion});
  if(path==='/api/status'&&request.method==='GET')return json({
    status:'ok',
    version,
    bridgeVersion,
    uptimeSeconds:Math.floor((Date.now()-startedAt)/1000),
    memoryMb:Math.round((process.memoryUsage().rss/1024/1024)*10)/10,
    upstream:getUpstreamMetrics(),
  });
  if(path==='/api/auth')return authentication(request);
  if(path==='/api/community')return community(request);
  if(path==='/api/launcher/join-ticket')return oneClickJoin(request);
  if(path==='/api/launcher')return launcher(request);
  if(path.startsWith('/api/weapons/')&&request.method!=='POST')return weaponDetail(request);
  if(path==='/api/steam'||path==='/api/steam/callback')return steamAccount(request);
  return api.fetch(request);
}

async function readBody(request:any) {
  const length=Number(request.headers['content-length']||0);
  if(length>16384)throw Object.assign(new Error('Request too large'),{status:413});
  const buffers=[];let size=0;
  for await(const chunk of request){size+=chunk.length;if(size>16384)throw Object.assign(new Error('Request too large'),{status:413});buffers.push(chunk);}
  return Buffer.concat(buffers);
}

export function start() {
  const server=createServer(async(incoming,outgoing)=>{
    const reqStarted=Date.now();
    const raw=incoming.url||'/';
    const method=incoming.method||'GET';
    const logPath=raw.split('?')[0].slice(0,200);
    try{
      if(!raw.startsWith('/')||raw.length>12000)throw Object.assign(new Error('Invalid URL'),{status:400});
      const headers=requestHeaders(incoming);
      const body=['GET','HEAD'].includes(method)?undefined:await readBody(incoming);
      const request=new Request(config.origin+raw,{method,headers,...(body?{body}: {})});
      const response=await dispatch(request);
      response.headers.set('X-Content-Type-Options','nosniff');response.headers.set('Referrer-Policy','strict-origin-when-cross-origin');
      // Same-origin application: don't inherit the hosted runtime's reflective CORS.
      for(const key of [...response.headers.keys()])if(key.startsWith('access-control-'))response.headers.delete(key);
      for(const [key,value]of response.headers){if(key!=='set-cookie')outgoing.setHeader(key,value);}
      const cookies=response.headers.getSetCookie();if(cookies.length)outgoing.setHeader('Set-Cookie',cookies);
      outgoing.statusCode=response.status;
      if(logPath.startsWith('/api/')||response.status>=400)logger.request({method,path:logPath,status:response.status,durationMs:Date.now()-reqStarted});
      if(method==='HEAD'||!response.body){await response.body?.cancel();outgoing.end();return;}
      const stream=Readable.fromWeb(response.body as any);stream.on('error',()=>outgoing.destroy());outgoing.on('close',()=>stream.destroy());stream.pipe(outgoing);
    }catch(error:any){
      const status=error.status||500;
      logger.request({method,path:logPath,status,durationMs:Date.now()-reqStarted,error:error.status?error.message:error.name});
      if(!outgoing.headersSent){outgoing.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});outgoing.end(JSON.stringify({error:error.status?error.message:'Service unavailable'}));}else outgoing.destroy();
      if(!error.status){logger.error('request_unhandled',error,{method,path:logPath});console.error('Reborn request failed:',error.name);}
    }
  });
  server.requestTimeout=30000;server.headersTimeout=15000;
  const port=process.env.PORT?Number(process.env.PORT):3000;
  server.listen(port,process.env.HOST||'127.0.0.1',()=>{
    const boundPort=(server.address() as any)?.port;
    logger.log('info','server_ready',{origin:config.origin,port:boundPort,version,bridgeVersion});
    console.log('Battlelog Reborn ready. Origin: '+config.origin+'; port: '+boundPort);
  });
  const stop=()=>server.close(()=>{logger.log('info','server_stop');database.close();process.exit(0);});
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
  return server;
}
