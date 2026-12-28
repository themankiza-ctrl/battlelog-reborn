export type Game = "bf4" | "bf1" | "bf6";

export const GAME_IDS: Game[] = ["bf4", "bf1", "bf6"];
export const isGame = (v: unknown): v is Game => v === "bf4" || v === "bf1" || v === "bf6";

export interface GameInfo {
  id: Game;
  name: string;
  short: string;
  year: number;
  accent: string;
  logo: string | null;
  sections: string[];
  rankCap: number | null;
  /** where live data comes from, shown in footers */
  serverSource: string;
  statsSource: string;
  weaponSource: string;
  cover: string;
}

const ALL = ["servers", "soldier", "weapons", "compare", "loadout-lab", "loadouts", "mechanics", "leaderboards", "databrowser", "ranks", "themes", "settings", "second-screen", "connections", "community", "analyst"];

export const GAMES: Record<Game, GameInfo> = {
  bf4: {
    id: "bf4",
    name: "Battlefield 4",
    short: "BF4",
    year: 2013,
    accent: "#ff7a00",
    logo: "/bl/header-logo-bf4.png",
    sections: [...ALL, "battlescreen", "launch-doctor"],
    rankCap: 140,
    serverSource: "Battlelog (live)",
    statsSource: "Battlelog + gametools.network",
    weaponSource: "sym.gg",
    cover: "/bl/section-select-bf4-56d900fe.jpg",
  },
  bf1: {
    id: "bf1",
    name: "Battlefield 1",
    short: "BF1",
    year: 2016,
    accent: "#c8a46a",
    logo: null,
    sections: ALL.filter((s) => s !== 'analyst'),
    rankCap: 150,
    serverSource: "gametools.network",
    statsSource: "gametools.network",
    weaponSource: "sym.gg",
    cover: "/bl/section-selection-bf1-a9d78e45.jpg",
  },
  bf6: {
    id: "bf6",
    name: "Battlefield 6",
    short: "BF6",
    year: 2025,
    accent: "#f04e23",
    logo: null,
    sections: ALL.filter((s) => s !== "databrowser"),
    rankCap: null,
    serverSource: "gametools.network",
    statsSource: "gametools.network",
    weaponSource: "sym.gg + battlefinity.gg",
    cover: "/img/themes/bg/bf4-commander.webp",
  },
};

export const NAV: { section: string; label: string; showInHeader?: false }[] = [
  { section: "", label: "Home" },
  { section: "servers", label: "Servers" },
  { section: "soldier", label: "Soldier" },
  { section: "battlescreen", label: "Battlescreen" },
  { section: "weapons", label: "Weapons" },
  { section: "compare", label: "Compare", showInHeader: false },
  { section: "loadout-lab", label: "Loadout Lab" },
  { section: "loadouts", label: "Loadouts" },
  { section: "launch-doctor", label: "Launch Doctor" },
  { section: "analyst", label: "Combat Analyst" },
  { section: "mechanics", label: "Mechanics", showInHeader: false },
  { section: "leaderboards", label: "Leaderboards" },
  { section: "community", label: "Community" },
  { section: "databrowser", label: "Data Browser", showInHeader: false },
  { section: "ranks", label: "Ranks" },
  { section: "themes", label: "Themes", showInHeader: false },
  { section: "settings", label: "Settings" },
  { section: "second-screen", label: "Second Screen" },
  { section: "connections", label: "Connections" },
];
