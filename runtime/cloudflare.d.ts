// Build-time alias only. runtime/env.mjs supplies the standalone Node services.
declare module 'cloudflare:workers' {
  export const env: { DB:any; REBORN_LAUNCHER_SIGNING_KEY?:string; STEAM_WEB_API_KEY?:string };
}
