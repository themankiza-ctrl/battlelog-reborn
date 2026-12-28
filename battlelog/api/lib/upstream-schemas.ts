import { z } from "zod";

/*
 * Structural contracts for provider payloads. They cover the containers the adapters
 * walk into, so a changed upstream shape becomes a clean BAD_GATEWAY and is never cached.
 * Unknown keys pass through. PHP providers send [] for an empty object, so nested
 * containers accept either form. Provider `errors` are left for the adapters to interpret.
 */
const container = z.custom<any>((v) => typeof v === "object" && v !== null).nullish();
const items = z.array(z.looseObject({})).nullish();
const payload = <T extends z.ZodRawShape>(shape: T): z.ZodType<any> => z.looseObject(shape).nullable();

export const battlelogServerList = payload({ globalContext: container });
export const battlelogServerDetail = payload({
  message: z.union([z.string(), z.looseObject({
    SERVER_INFO: z.looseObject({
      maps: z.union([z.looseObject({ maps: items }), z.array(z.unknown())]).nullish(),
      settings: container,
      extendedInfo: container,
    }).nullish(),
    SERVER_PLAYERS: items,
  }), z.array(z.unknown())]).nullish(),
});
export const battlelogUser = payload({
  context: z.union([z.looseObject({ profilePersonas: items, profileCommon: container }), z.array(z.unknown())]).nullish(),
});
export const battlelogOverview = payload({ data: container });
export const keeperSnapshot = payload({
  snapshot: z.looseObject({ teamInfo: container }).nullish(),
});

export const gametoolsServerList = payload({ servers: z.array(z.unknown()).nullish() });
export const gametoolsServerDetail = payload({ rotation: items, settings: container, teams: container });
export const gametoolsScoreboard = payload({
  teams: z.array(z.looseObject({ players: items })).nullish(),
  serverinfo: container,
  que: z.array(z.unknown()).nullish(),
});
export const gametoolsProfile = payload({
  weapons: items,
  vehicles: items,
  classes: items,
  gamemodes: items,
  gameModes: items,
});
export const gametoolsStatus = payload({});
export const folderListing: z.ZodType<any> = z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]);
