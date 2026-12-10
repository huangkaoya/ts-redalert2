import { IniFile } from '../../data/IniFile';
import type { IniSection } from '../../data/IniSection';
import type { Archive } from '../../data/vfs/Archive';
import { RACE_CARS } from './RaceCatalog';

const WEAPON_FIELD = /^(?:Primary|Secondary|ElitePrimary|EliteSecondary|DeathWeapon|OccupyWeapon|EliteOccupyWeapon|(?:Elite)?Weapon\d+)$/i;

function getRequiredSection(ini: IniFile, name: string): IniSection {
  const section = ini.getSection(name) ?? ini.getOrderedSections().find(section => section.name.toLowerCase() === name.toLowerCase());
  if (!section) throw new Error(`Race data is missing [${name}]`);
  return section;
}

function replaceSection(ini: IniFile, section: IniSection): void {
  const name = section.name.toLowerCase();
  for (const key of ini.sections.keys()) {
    if (key !== section.name && key.toLowerCase() === name) ini.sections.delete(key);
  }
  ini.sections.set(section.name, section.clone());
}

/** Race was designed around the WERHD roster. Preserve Yuri's world and Houses,
 * and install the entire roster only in the match that will run this mode. */
export function prepareYuriRaceRules(
  baseRules: IniFile,
  baseArt: IniFile,
  overlay: Pick<Archive, 'openFile'>,
): { rules: IniFile; art: IniFile } {
  const raceRules = new IniFile(overlay.openFile('rules.ini'));
  const raceArt = new IniFile(overlay.openFile('art.ini'));
  const rules = baseRules.clone();
  const art = baseArt.clone();
  const vehicleTypes = getRequiredSection(rules, 'VehicleTypes');
  const existingVehicles = new Set(vehicleTypes.entries.values());
  let nextVehicleIndex = 1 + Math.max(0, ...Array.from(vehicleTypes.entries.keys(), Number).filter(Number.isFinite));
  const weapons = new Set<string>();

  for (const { vehicleName } of RACE_CARS) {
    const vehicle = getRequiredSection(raceRules, vehicleName);
    replaceSection(rules, vehicle);
    if (!existingVehicles.has(vehicleName)) vehicleTypes.set(String(nextVehicleIndex++), vehicleName);
    const image = vehicle.getString('Image', vehicleName);
    replaceSection(art, getRequiredSection(raceArt, image));
    // Unit art is also used when a map changes the image of a named vehicle.
    const unitArt = image !== vehicleName && raceArt.getSection(vehicleName);
    if (unitArt) replaceSection(art, unitArt);
    for (const [key, value] of vehicle.entries) {
      if (WEAPON_FIELD.test(key) && typeof value === 'string' && value && value.toLowerCase() !== 'none') {
        weapons.add(value);
      }
    }
  }

  for (const name of weapons) {
    const weapon = getRequiredSection(raceRules, name);
    replaceSection(rules, weapon);
    for (const key of ['Projectile', 'Warhead']) {
      const dependency = weapon.getString(key);
      if (dependency && dependency.toLowerCase() !== 'none') {
        replaceSection(rules, getRequiredSection(raceRules, dependency));
      }
    }
  }
  return { rules, art };
}
