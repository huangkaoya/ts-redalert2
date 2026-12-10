import { raceVehicleBalance } from "./RaceBalance";
import type { RaceWeaponKind } from "./RaceWeapons";

export enum RaceSkillId {
  ChronoDash = "chronoDash",
  RocketBarrage = "rocketBarrage",
  PrismBeam = "prismBeam",
  ArmorPierce = "armorPierce",
  MirageCloak = "mirageCloak",
  DemoBlast = "demoBlast",
  ToxinCloud = "toxinCloud",
  GuerrillaNitro = "guerrillaNitro",
  TeslaShock = "teslaShock",
  ChaosField = "chaosField",
}

export enum RaceItemId {
  Nitro = "nitro",
  Repair = "repair",
  IronCurtain = "ironCurtain",
  OilSlick = "oilSlick",
  EmpNeedle = "empNeedle",
  HomingRocket = "homingRocket",
  DeathDrone = "deathDrone",
  GuidedRocket = "guidedRocket",
}

export interface RaceCarSpec {
  countryName: string;
  vehicleName: string;
  uiName: string;
  weaponKind: RaceWeaponKind;
  skill: RaceSkillId;
  skillTicks: number;
  mass: number;
  accel: number;
  maxSpeed: number;
  turnRate: number;
}

export const RACE_ITEM_DURATION_TICKS: Record<RaceItemId, number> = {
  [RaceItemId.Nitro]: 22,
  [RaceItemId.Repair]: 1,
  [RaceItemId.IronCurtain]: 5 * 15,
  [RaceItemId.OilSlick]: 45,
  [RaceItemId.EmpNeedle]: 12,
  [RaceItemId.HomingRocket]: 1,
  [RaceItemId.DeathDrone]: 1,
  [RaceItemId.GuidedRocket]: 1,
};

export const RACE_SKILL_LABEL: Record<RaceSkillId, string> = {
  [RaceSkillId.ChronoDash]: "超时空短冲",
  [RaceSkillId.RocketBarrage]: "火箭齐射",
  [RaceSkillId.PrismBeam]: "光棱减速",
  [RaceSkillId.ArmorPierce]: "穿甲推进",
  [RaceSkillId.MirageCloak]: "幻影隐匿",
  [RaceSkillId.DemoBlast]: "爆破冲击",
  [RaceSkillId.ToxinCloud]: "毒素云",
  [RaceSkillId.GuerrillaNitro]: "游击氮氧",
  [RaceSkillId.TeslaShock]: "磁暴震击",
  [RaceSkillId.ChaosField]: "混沌力场",
};

export const RACE_ITEM_LABEL: Record<RaceItemId, string> = {
  [RaceItemId.Nitro]: "氮氧",
  [RaceItemId.Repair]: "维修",
  [RaceItemId.IronCurtain]: "铁幕碎片",
  [RaceItemId.OilSlick]: "机油",
  [RaceItemId.EmpNeedle]: "磁暴针",
  [RaceItemId.HomingRocket]: "追踪弹",
  [RaceItemId.DeathDrone]: "致命蜘蛛",
  [RaceItemId.GuidedRocket]: "制导火箭",
};

export const RACE_ITEM_DESCRIPTION: Partial<Record<RaceItemId, string>> = {
  [RaceItemId.DeathDrone]: "放出恐怖机器人追踪最近敌人，可在钻入前锁定击毁。钻入后每秒损失 60 耐久，进入维修厂才能清除。",
  [RaceItemId.GuidedRocket]: "无视射程锁定最近敌车，造成 650 伤害，不向目标预警；铁幕可抵挡。",
  [RaceItemId.HomingRocket]: "全图锁定发射时的第一名，一发击毁；铁幕可抵挡。第一名是自己或盟友时保留道具。",
  [RaceItemId.IronCurtain]: "5 秒无敌，抵挡炮火和追踪弹。",
};

const CARS: Array<Omit<RaceCarSpec, "mass" | "accel" | "maxSpeed" | "turnRate">> = [
  {
    countryName: "Americans",
    vehicleName: "MTNK",
    uiName: "Name:MTNK",
    weaponKind: "shell",
    skill: RaceSkillId.ChronoDash,
    skillTicks: 12 * 15,
  },
  {
    countryName: "Alliance",
    vehicleName: "FV",
    uiName: "Name:FV",
    weaponKind: "missile",
    skill: RaceSkillId.RocketBarrage,
    skillTicks: 13 * 15,
  },
  {
    countryName: "French",
    vehicleName: "SREF",
    uiName: "Name:SREF",
    weaponKind: "prism",
    skill: RaceSkillId.PrismBeam,
    skillTicks: 13 * 15,
  },
  {
    countryName: "Germans",
    vehicleName: "APOC",
    uiName: "Name:APOC",
    weaponKind: "shell",
    skill: RaceSkillId.ArmorPierce,
    skillTicks: 14 * 15,
  },
  {
    countryName: "British",
    vehicleName: "BGGY",
    uiName: "Name:CFV",
    weaponKind: "missile",
    skill: RaceSkillId.MirageCloak,
    skillTicks: 15 * 15,
  },
  {
    countryName: "Africans",
    vehicleName: "HTK",
    uiName: "Name:HTK",
    weaponKind: "shell",
    skill: RaceSkillId.DemoBlast,
    skillTicks: 14 * 15,
  },
  {
    countryName: "Arabs",
    vehicleName: "HTNK",
    uiName: "Name:HTNK",
    weaponKind: "shell",
    skill: RaceSkillId.ToxinCloud,
    skillTicks: 14 * 15,
  },
  {
    countryName: "Confederation",
    vehicleName: "LTNK",
    uiName: "Name:LTNK",
    weaponKind: "shell",
    skill: RaceSkillId.GuerrillaNitro,
    skillTicks: 11 * 15,
  },
  {
    countryName: "Russians",
    vehicleName: "TTNK",
    uiName: "Name:TTNK",
    weaponKind: "tesla",
    skill: RaceSkillId.TeslaShock,
    skillTicks: 14 * 15,
  },
  {
    countryName: "YuriCountry",
    vehicleName: "HOWI",
    uiName: "Name:APOCChina",
    weaponKind: "shell",
    skill: RaceSkillId.ChaosField,
    skillTicks: 16 * 15,
  },
];

export const RACE_CARS: readonly RaceCarSpec[] = CARS.map(car => {
  const { mass, accel, maxSpeed, turnRate } = raceVehicleBalance(car.vehicleName);
  return { ...car, mass, accel, maxSpeed, turnRate };
});

export function getRaceCarSpec(countryName: string | undefined): RaceCarSpec {
  const spec = RACE_CARS.find((entry) => entry.countryName === countryName);
  if (!spec)
    throw new Error(`Unknown race country: ${countryName ?? "unselected"}`);
  return spec;
}

export function resolveRaceVehicleName(
  countryName: string | undefined,
  hasVehicle: (name: string) => boolean,
): { spec: RaceCarSpec; vehicleName: string } {
  const spec = getRaceCarSpec(countryName);
  if (!hasVehicle(spec.vehicleName))
    throw new Error(
      `Fixed race vehicle ${spec.vehicleName} is unavailable for ${countryName}`,
    );
  return { spec, vehicleName: spec.vehicleName };
}

export const ALL_RACE_ITEMS: RaceItemId[] = [
  RaceItemId.Nitro,
  RaceItemId.Repair,
  RaceItemId.IronCurtain,
  RaceItemId.OilSlick,
  RaceItemId.EmpNeedle,
  RaceItemId.HomingRocket,
  RaceItemId.DeathDrone,
  RaceItemId.GuidedRocket,
];

export function raceVehicleLabel(vehicleName: string, strings: { get(key: string): string }): string {
  const spec = CARS.find(car => car.vehicleName === vehicleName);
  if (!spec) throw new Error(`Unknown race vehicle ${vehicleName}`);
  const label = strings.get(spec.uiName);
  if (!label || label === spec.uiName) throw new Error(`Missing race vehicle translation ${spec.uiName}`);
  return label;
}
