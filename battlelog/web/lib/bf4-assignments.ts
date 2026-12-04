export const assignmentPacks = {
  "China Rising": "https://primagames.com/eguides/battlefield-4-eguide/china-rising/rising-china-compendium",
  "Second Assault": "https://primagames.com/eguides/battlefield-4-eguide/second-assault/second-assault-compendium",
  "Naval Strike": "https://primagames.com/eguides/battlefield-4-eguide/naval-strike/naval-strike-compendium",
  "Dragon’s Teeth": "https://primagames.com/eguides/battlefield-4-eguide/dragons-teeth/dragons-teeth-compendium",
} as const;

export type AssignmentPack = keyof typeof assignmentPacks;

type Objective = { id: string; label: string; target: number };
type Assignment = {
  id: string;
  name: string;
  reward: string;
  pack: AssignmentPack;
  requires?: string;
  maps?: string[];
  mode?: string;
  objectives: Objective[];
};

// Keep same-round requirements together so the checklist cannot combine results from separate rounds.
export const assignments: readonly Assignment[] = [
  { id: "open-fire", name: "Open Fire", reward: "L85A2", pack: "China Rising", objectives: [
    { id: "ribbons", label: "Assault ribbons", target: 3 },
    { id: "round", label: "Get a kill with each in one round: pistol, 40 mm grenade and defibrillator.", target: 1 },
  ] },
  { id: "make-a-dent", name: "Make a Dent", reward: "MP7", pack: "China Rising", objectives: [
    { id: "air", label: "Destroy an aircraft with portable anti-air.", target: 1 },
    { id: "ribbons", label: "Anti-Vehicle ribbons", target: 3 },
  ] },
  { id: "powder-keg", name: "Powder Keg", reward: "RPK-74M", pack: "China Rising", objectives: [
    { id: "mortar", label: "Get a mortar kill.", target: 1 },
    { id: "ribbons", label: "LMG ribbons", target: 3 },
  ] },
  { id: "need-only-one", name: "Need Only One", reward: "L96A1", pack: "China Rising", objectives: [
    { id: "ribbons", label: "Sniper Rifle ribbons", target: 3 },
    { id: "round", label: "Get a kill with each in one round: shotgun, DMR and C4.", target: 1 },
  ] },
  { id: "multi-talent", name: "Multi Talent", reward: "MTAR-21", pack: "China Rising", objectives: [
    { id: "round", label: "Get a kill with each in one round: sniper rifle, assault rifle, LMG and grenade.", target: 1 },
  ] },
  { id: "dead-stop", name: "Dead Stop", reward: "DAO-12", pack: "Second Assault", maps: ["XP0_Caspian"], objectives: [
    { id: "round", label: "In one round on Caspian Border 2014, earn a Shotgun ribbon and operate the security gate.", target: 1 },
  ] },
  { id: "express-train", name: "Express Train", reward: "F2000", pack: "Second Assault", maps: ["XP0_Metro"], objectives: [
    { id: "ribbon", label: "Earn an Assault Rifle ribbon.", target: 1 },
    { id: "round", label: "In one round, earn 2 Kill Assist ribbons and get 10 kills inside Operation Metro.", target: 1 },
  ] },
  { id: "co-pilot", name: "Co-Pilot", reward: "AS VAL", pack: "Second Assault", objectives: [
    { id: "helicopter", label: "Minutes spent in helicopters", target: 10 },
    { id: "repairs", label: "Squad repairs", target: 10 },
  ] },
  { id: "dust-devil", name: "Dust Devil", reward: "M60E4", pack: "Second Assault", maps: ["XP0_Oman"], objectives: [
    { id: "ribbon", label: "Earn an Anti-Vehicle ribbon.", target: 1 },
    { id: "vehicles", label: "Vehicles destroyed on Gulf of Oman 2014", target: 5 },
  ] },
  { id: "eagles-nest", name: "Eagle’s Nest", reward: "GOL Magnum", pack: "Second Assault", maps: ["XP0_Caspian", "XP0_Firestorm"], objectives: [
    { id: "round", label: "In one round, earn a Sniper Rifle ribbon and get 5 kills from the tall tower on Caspian Border or Operation Firestorm.", target: 1 },
  ] },
  { id: "spare-time-sniper", name: "Spare Time Sniper", reward: "AR-160", pack: "Naval Strike", objectives: [
    { id: "ribbons", label: "Assault Rifle ribbons", target: 3 },
    { id: "headshots", label: "Assault rifle headshots", target: 20 },
  ] },
  { id: "packing-a-punch", name: "Packing a Punch", reward: "SR-2", pack: "Naval Strike", objectives: [
    { id: "boats", label: "Watercraft destroyed", target: 20 },
  ] },
  { id: "swiss-cheese", name: "Swiss Cheese", reward: "AWS", pack: "Naval Strike", objectives: [
    { id: "ribbons", label: "LMG ribbons", target: 3 },
    { id: "vehicles", label: "Vehicles destroyed while playing Support", target: 3 },
  ] },
  { id: "always-deadly", name: "Always Deadly", reward: "SR338", pack: "Naval Strike", maps: ["XP2_001", "XP2_002", "XP2_003", "XP2_004"], objectives: [
    { id: "ribbons", label: "Sniper Rifle ribbons", target: 3 },
    { id: "c4", label: "C4 kills on Naval Strike maps", target: 5 },
  ] },
  { id: "curve-ball", name: "Curve Ball", reward: "SW40", pack: "Naval Strike", objectives: [
    { id: "grenade", label: "RGO Impact grenade kills", target: 10 },
  ] },
  { id: "big-splash", name: "Big Splash", reward: "Unica 6", pack: "Dragon’s Teeth", maps: ["XP3_WtrFront"], objectives: [
    { id: "gate", label: "Activate the Sunken Dragon floodgates.", target: 1 },
    { id: "swimming", label: "Kills while swimming", target: 5 },
  ] },
  { id: "lions-tigers-bears", name: "Lions and Tigers and Bears", reward: "Bulldog", pack: "Dragon’s Teeth", objectives: [
    { id: "support", label: "On-foot Support kills as Assault on foot", target: 10 },
    { id: "engineer", label: "On-foot Engineer kills as Assault on foot", target: 10 },
    { id: "recon", label: "On-foot Recon kills as Assault on foot", target: 10 },
  ] },
  { id: "not-the-weakest-link", name: "Not the Weakest Link", reward: "MPX", pack: "Dragon’s Teeth", mode: "34359738368", objectives: [
    { id: "ribbons", label: "PDW ribbons", target: 2 },
    { id: "links", label: "Points linked in Chain Link", target: 10 },
    { id: "orders", label: "Squad Order Followed bonuses", target: 10 },
  ] },
  { id: "the-i-in-team", name: "The ‘I’ in Team", reward: "CS5", pack: "Dragon’s Teeth", objectives: [
    { id: "ribbons", label: "Sniper Rifle ribbons", target: 2 },
    { id: "spawns", label: "Spawns on your radio beacon", target: 10 },
    { id: "assists", label: "Spot assists", target: 20 },
  ] },
  { id: "recoil-kinetics", name: "Recoil Kinetics", reward: "DEAGLE 44", pack: "Dragon’s Teeth", requires: "Big Splash", objectives: [
    { id: "headshots", label: "Headshots with the Unica 6", target: 20 },
  ] },
];

export type AssignmentProgress = Record<string, Record<string, number>>;

export function normalizeAssignmentProgress(input: unknown): AssignmentProgress {
  const result: AssignmentProgress = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return result;
  const stored = input as Record<string, unknown>;
  for (const { id, objectives } of assignments) {
    const entry = stored[id];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const values = entry as Record<string, unknown>;
    for (const objective of objectives) {
      const value = values[objective.id];
      if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
        (result[id] ??= {})[objective.id] = Math.min(value, objective.target);
      }
    }
  }
  return result;
}
