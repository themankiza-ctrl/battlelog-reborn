// Single source of truth lives in db/schema.ts (all 26 tables match drizzle/0000-0011).
// Re-export only the subset imported by legacy battlelog/api modules to avoid schema drift.
export { soldiers, favorites } from "../../../db/schema";

