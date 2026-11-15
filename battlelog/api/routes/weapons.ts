import { z } from "zod";
import { base } from "../__core/app";
import type { WeaponFile } from "../../web/lib/weapons";
import bf4 from "../../../public/data/weapons-bf4.json";
import bf1 from "../../../public/data/weapons-bf1.json";
import bf6 from "../../../public/data/weapons-bf6.json";
const datasets = { bf4, bf1, bf6 } as unknown as Record<"bf4" | "bf1" | "bf6", WeaponFile>;
export const weapons = {
  list: base.input(z.object({ game: z.enum(["bf4", "bf1", "bf6"]) })).handler(({ input }) => datasets[input.game]),
};
