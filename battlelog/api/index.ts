import type { RouterClient } from "@orpc/server";
import { createApp } from "./__core/app";
import { ping } from "./routes/ping";
import { servers } from "./routes/servers";
import { players } from "./routes/players";
import { leaderboards } from "./routes/leaderboards";
import { databrowser } from "./routes/databrowser";
import { favorites } from "./routes/favorites";
import { status } from "./routes/status";
import { weapons } from "./routes/weapons";
import { analyst } from "./routes/analyst";

// API features are oRPC procedures, one file per feature in ./routes/.
export const router = {
  ping,
  servers,
  players,
  leaderboards,
  databrowser,
  favorites,
  status,
  weapons,
  analyst,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);

export default app;
