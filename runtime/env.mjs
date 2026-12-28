import { join } from 'node:path';
import { loadConfig,root } from './config.mjs';
import { NodeDatabase } from './sqlite.mjs';
export const config=loadConfig();
export const database=new NodeDatabase(join(config.dataDir,'reborn.sqlite'),join(root,'drizzle'));
export const env={DB:database,REBORN_LAUNCHER_SIGNING_KEY:config.ticketKey,STEAM_WEB_API_KEY:config.steamKey,REBORN_BF6_FEED_URL:process.env.REBORN_BF6_FEED_URL,REBORN_BF6_FEED_TOKEN:process.env.REBORN_BF6_FEED_TOKEN,REBORN_ANALYST_AI_URL:process.env.REBORN_ANALYST_AI_URL,REBORN_ANALYST_AI_MODEL:process.env.REBORN_ANALYST_AI_MODEL,REBORN_ANALYST_AI_TOKEN:process.env.REBORN_ANALYST_AI_TOKEN};
