import { ORPCError } from '@orpc/server';
import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { base } from '../__core/app';
import { identity } from '../../auth/service';
import { Analyst, AnalystError } from '../../analyst/service';
import { Challenges } from '../../analyst/challenges';
import { askModel, modelStatus } from '../../analyst/model';
import { loadPlayerProfile } from './players';

async function service(headers:Headers){
  if(!env.DB)throw new ORPCError('SERVICE_UNAVAILABLE',{message:'Tracking is unavailable.'});
  const user=await identity(env.DB,headers);if(!user)throw new ORPCError('UNAUTHORIZED',{message:'Sign in to use account tracking.'});
  const member=await env.DB.prepare('SELECT id FROM members WHERE auth_id=?').bind(user).first() as {id:string}|null;
  if(!member)throw new ORPCError('CONFLICT',{message:'Create a Reborn profile in Com Center first.'});
  return new Analyst(env.DB,member.id,(game,name)=>loadPlayerProfile({game,name}));
}
async function run<T>(headers:Headers,fn:(s:Analyst)=>Promise<T>):Promise<T>{
  try{return await fn(await service(headers));}catch(e){
    if(e instanceof AnalystError){const code=e.status===400?'BAD_REQUEST':e.status===403?'FORBIDDEN':e.status===404?'NOT_FOUND':e.status===429?'TOO_MANY_REQUESTS':'CONFLICT';throw new ORPCError(code,{message:e.message});}throw e;
  }
}
const tracked = z.object({id:z.string().uuid()});
function modelConfig(){const e=env as unknown as Record<string,string|undefined>;return {url:e.REBORN_ANALYST_AI_URL,model:e.REBORN_ANALYST_AI_MODEL,token:e.REBORN_ANALYST_AI_TOKEN};}
async function challenge(headers:Headers){const analyst=await service(headers);const user=await identity(env.DB!,headers);const member=await env.DB!.prepare('SELECT id FROM members WHERE auth_id=?').bind(user).first() as {id:string}|null;if(!member)throw new AnalystError(409,'Create a Reborn profile first.');return new Challenges(env.DB!,member.id,analyst);}
async function runChallenge<T>(headers:Headers,fn:(c:Challenges)=>Promise<T>):Promise<T>{try{return await fn(await challenge(headers));}catch(e){if(e instanceof AnalystError){const code=e.status===400?'BAD_REQUEST':e.status===403?'FORBIDDEN':e.status===404?'NOT_FOUND':e.status===429?'TOO_MANY_REQUESTS':'CONFLICT';throw new ORPCError(code,{message:e.message});}throw e;}}
export const analyst={
  list:base.input(z.object({})).handler(({context})=>run(context.headers,s=>s.list())),
  track:base.input(z.object({game:z.enum(['bf4','bf6']),name:z.string().trim().min(1).max(40)})).handler(({context,input})=>run(context.headers,s=>s.track(input.game,input.name))),
  read:base.input(tracked).handler(({context,input})=>run(context.headers,s=>s.read(input.id))),
  refresh:base.input(tracked).handler(({context,input})=>run(context.headers,s=>s.refresh(input.id))),
  start:base.input(tracked).handler(({context,input})=>run(context.headers,s=>s.start(input.id))),
  end:base.input(tracked).handler(({context,input})=>run(context.headers,s=>s.end(input.id))),
  remove:base.input(tracked).handler(({context,input})=>run(context.headers,s=>s.remove(input.id))),
  challenges:base.input(z.object({groupId:z.string().uuid()})).handler(({context,input})=>runChallenge(context.headers,c=>c.list(input.groupId))),
  createChallenge:base.input(z.object({groupId:z.string().uuid(),weaponName:z.string().trim().min(1).max(100),weaponType:z.string().trim().max(80),target:z.number().int().min(1).max(100000),days:z.number().int().min(1).max(30)})).handler(({context,input})=>runChallenge(context.headers,c=>c.create(input.groupId,input.weaponName,input.weaponType,input.target,input.days))),
  joinChallenge:base.input(z.object({id:z.string().uuid(),trackerId:z.string().uuid()})).handler(({context,input})=>runChallenge(context.headers,c=>c.join(input.id,input.trackerId))),
  leaveChallenge:base.input(tracked).handler(({context,input})=>runChallenge(context.headers,c=>c.leave(input.id))),
  deleteChallenge:base.input(tracked).handler(({context,input})=>runChallenge(context.headers,c=>c.remove(input.id))),
  modelStatus:base.input(z.object({})).handler(({context})=>run(context.headers,async()=>modelStatus(modelConfig()))),
  askModel:base.input(z.object({id:z.string().uuid(),question:z.string().trim().min(1).max(300)})).handler(({context,input})=>run(context.headers,async s=>{
    const history=await s.read(input.id),current=history.snapshots.at(-1)?.data,previous=history.snapshots.length>1?history.snapshots[0].data:null;
    if(!current)throw new AnalystError(409,'No snapshot available.');
    const user=await identity(env.DB!,context.headers),now=Date.now();const limit=await env.DB!.prepare('INSERT INTO social_limits(id,window,count) VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window RETURNING count').bind('analyst-model:'+user,Math.floor(now/300000)).first() as {count:number}|null;
    if(!limit || limit.count>5)throw new AnalystError(429,'Too many model requests. Try again later.');
    try{return {answer:await askModel(modelConfig(),input.question,current,previous)};}catch{throw new AnalystError(409,'The configured AI model could not respond.');}
  })),
};
