// BF4 lookup tables, extracted from the live Battlelog JS bundles (warsaw).
// Expansion bitmasks verified against Battlelog playlist data.

export const BF4_MODES: Record<string, { name: string; short: string }> = {
  "64": {
    "name": "Conquest Large",
    "short": "CQL"
  },
  "1": {
    "name": "Conquest",
    "short": "CQ"
  },
  "2097152": {
    "name": "Obliteration",
    "short": "OB"
  },
  "1024": {
    "name": "Domination",
    "short": "DOM"
  },
  "2": {
    "name": "Rush",
    "short": "RUSH"
  },
  "8": {
    "name": "Squad Deathmatch",
    "short": "SQDM"
  },
  "32": {
    "name": "Team Deathmatch",
    "short": "TDM"
  },
  "16777216": {
    "name": "Defuse",
    "short": "DEF"
  },
  "8388608": {
    "name": "Air Superiority",
    "short": "AS"
  },
  "524288": {
    "name": "Capture the Flag",
    "short": "CTF"
  },
  "67108864": {
    "name": "Carrier Assault Large",
    "short": "CAL"
  },
  "134217728": {
    "name": "Carrier Assault",
    "short": "CA"
  },
  "34359738368": {
    "name": "Chain Link",
    "short": "CL"
  },
  "68719476736": {
    "name": "Conquest Ladder",
    "short": "CQLD"
  },
  "137438953472": {
    "name": "Squad Obliteration",
    "short": "SOB"
  },
  "512": {
    "name": "Gun Master",
    "short": "GM"
  },
  "33554432": {
    "name": "Carrier Assault",
    "short": "CA"
  }
};

export const BF4_MAPS: Record<string, string> = {
  "MP_Abandoned": "Zavod 311",
  "MP_Damage": "Lancang Dam",
  "MP_Flooded": "Flood Zone",
  "MP_Journey": "Golmud Railway",
  "MP_Naval": "Paracel Storm",
  "MP_Prison": "Operation Locker",
  "MP_Resort": "Hainan Resort",
  "MP_Siege": "Siege of Shanghai",
  "MP_TheDish": "Rogue Transmission",
  "MP_Tremors": "Dawnbreaker",
  "XP0_Caspian": "Caspian Border 2014",
  "XP0_Firestorm": "Operation Firestorm 2014",
  "XP0_Metro": "Operation Metro 2014",
  "XP0_Oman": "Gulf of Oman 2014",
  "XP1_001": "Silk Road",
  "XP1_002": "Altai Range",
  "XP1_003": "Guilin Peaks",
  "XP1_004": "Dragon Pass",
  "XP2_001": "Lost Islands",
  "XP2_002": "Nansha Strike",
  "XP2_003": "Wave Breaker",
  "XP2_004": "Operation Mortar",
  "XP3_MarketPl": "Pearl Market",
  "XP3_Prpganda": "Propaganda",
  "XP3_UrbanGdn": "Lumphini Garden",
  "XP3_WtrFront": "Sunken Dragon",
  "XP4_Arctic": "Operation Whiteout",
  "XP4_SubBase": "Hammerhead",
  "XP4_Titan": "Hangar 21",
  "XP4_WlkrFtry": "Giants of Karelia",
  "XP5_Night_01": "Zavod: Graveyard Shift",
  "XP6_CMP": "Operation Outbreak",
  "XP7_Valley": "Dragon Valley 2015"
};

export const BF4_EXPANSIONS: Record<number, { name: string; short: string }> = {
  0: { name: "Battlefield 4", short: "BF4" },
  524288: { name: "Second Assault", short: "SA" },
  1048576: { name: "China Rising", short: "CR" },
  2097152: { name: "Naval Strike", short: "NS" },
  4194304: { name: "Dragon's Teeth", short: "DT" },
  8388608: { name: "Final Stand", short: "FS" },
};

export const BF4_PRESETS: Record<number, string> = {
  1: "Normal",
  2: "Hardcore",
  4: "Infantry Only",
  8: "Custom",
  32: "Classic",
  64: "New Players Only",
};

export const BF4_REGIONS: Record<number, string> = {
  1: "North America",
  2: "South America",
  4: "Antarctica",
  8: "Africa",
  16: "Europe",
  32: "Asia",
  64: "Oceania",
};

export const BF4_SETTINGS: Record<string, { name: string; type: string; unit: string; default: number }> = {
  "osls": {
    "name": "ONLY SQUAD LEADER SPAWN",
    "type": "bool",
    "unit": "",
    "default": 0
  },
  "v3ca": {
    "name": "3P VEHICLE CAM",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "v3sp": {
    "name": "USE 3D SPOTTING",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vaba": {
    "name": "TEAM BALANCE",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vbdm": {
    "name": "BULLET DAMAGE MODIFIER IN %",
    "type": "int",
    "unit": "percent",
    "default": 100
  },
  "vffi": {
    "name": "FRIENDLY FIRE",
    "type": "bool",
    "unit": "",
    "default": 0
  },
  "vgmc": {
    "name": "TEAM TICKET COUNT %",
    "type": "int",
    "unit": "percent",
    "default": 100
  },
  "vhud": {
    "name": "SHOW HUD",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vkca": {
    "name": "KILL CAM",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vmin": {
    "name": "SHOW MINIMAP",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vmsp": {
    "name": "USE MINIMAP SPOTTING",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vnit": {
    "name": "KICK IDLE PLAYER AFTER SECONDS",
    "type": "int",
    "unit": "s",
    "default": 300
  },
  "vnta": {
    "name": "SHOW ENEMY NAME TAGS",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vpmd": {
    "name": "PLAYER MAN DOWN TIME IN %",
    "type": "int",
    "unit": "percent",
    "default": 100
  },
  "vprt": {
    "name": "PLAYER RESPAWN TIME IN %",
    "type": "int",
    "unit": "percent",
    "default": 100
  },
  "vrhe": {
    "name": "REGENERATIVE HEALTH",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vshe": {
    "name": "PLAYER HEALTH IN %",
    "type": "int",
    "unit": "percent",
    "default": 100
  },
  "vtkc": {
    "name": "# OF TK BEFORE PLAYER IS KICKED",
    "type": "int",
    "unit": "#",
    "default": 5
  },
  "vtkk": {
    "name": "BAN PLAYER AFTER OF KICKS",
    "type": "int",
    "unit": "#",
    "default": 3
  },
  "vvsa": {
    "name": "VEHICLES",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vvsd": {
    "name": "VEHICLE RESPAWN DELAY %",
    "type": "int",
    "unit": "percent",
    "default": 100
  },
  "vsbb": {
    "name": "SQUAD BALANCE",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "gmwp": {
    "name": "GUN MASTER WEAPON PRESET",
    "type": "int",
    "unit": "",
    "default": 0
  },
  "vinb": {
    "name": "IDLE BAN ROUNDS",
    "type": "int",
    "unit": "#",
    "default": 0
  },
  "vfrm": {
    "name": "FAIR FIGHT REPORT MODE",
    "type": "int",
    "unit": "",
    "default": 0
  },
  "vtbr": {
    "name": "TICKET BLEED RATE %",
    "type": "int",
    "unit": "percent",
    "default": 100
  },
  "vrtl": {
    "name": "ROUND TIME LIMIT %",
    "type": "int",
    "unit": "percent",
    "default": 100
  },
  "vmst": {
    "name": "MIN. PLAYERS TO START",
    "type": "int",
    "unit": "#",
    "default": 2
  },
  "vprc": {
    "name": "PRE-ROUND",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vrlc": {
    "name": "ROUND LOCKDOWN COUNTDOWN",
    "type": "int",
    "unit": "s",
    "default": 15
  },
  "vprp": {
    "name": "PRE-ROUND PLAYERS",
    "type": "int",
    "unit": "#",
    "default": 15
  },
  "aaro": {
    "name": "AIM ASSIST AUTO-ROTATION",
    "type": "bool",
    "unit": "",
    "default": 0
  },
  "vicc": {
    "name": "INFANTRY CLASSIC CONTROLS",
    "type": "bool",
    "unit": "",
    "default": 0
  },
  "vnip": {
    "name": "IDLE KICK MIN. PLAYERS",
    "type": "int",
    "unit": "#",
    "default": 0
  },
  "vhit": {
    "name": "HIT INDICATORS",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vcmd": {
    "name": "COMMANDER",
    "type": "bool",
    "unit": "",
    "default": 1
  },
  "vrsp": {
    "name": "ROUND START PLAYERS",
    "type": "int",
    "unit": "#",
    "default": 4
  },
  "aasl": {
    "name": "AIM ASSIST SLOWDOWN",
    "type": "bool",
    "unit": "",
    "default": 0
  },
  "vmpl": {
    "name": "MAX PLAYERS",
    "type": "int",
    "unit": "#",
    "default": 64
  },
  "vprb": {
    "name": "PRE-ROUND BALANCE",
    "type": "int",
    "unit": "s",
    "default": 30
  }
};
