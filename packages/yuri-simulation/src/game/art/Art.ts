import { IniSection } from '../../data/IniSection';
import { ObjectType } from '../../engine/type/ObjectType';
import * as ObjectRulesModule from '../rules/ObjectRules';
import * as ObjectArtModule from './ObjectArt';

export interface ArtObjectRules {
  type: ObjectType;
  name: string;
  imageName: string;
}

export interface ArtProjectileRules extends ArtObjectRules {}

/** Collection consumed via forEach — matches both Rules[] and Map<string, Rules>. */
export interface ArtObjectRulesCollection<Rules extends ArtObjectRules> {
  forEach(callback: (rules: Rules) => void): void;
}

export interface ArtRules<Rules extends ArtObjectRules> {
  /**
   * Structural forEach (not Map) so Rules' Map&lt;Type, Map&lt;name, Rules&gt;&gt;
   * and array-backed maps both assign without invariance casts.
   */
  allObjectRules: {
    forEach(
      callback: (rules: ArtObjectRulesCollection<Rules>, objectType: ObjectType) => void,
    ): void;
  };
  animationNames: Set<string>;
  hasObject(name: string, objectType: ObjectType): boolean | undefined;
  getObject(name: string, objectType: ObjectType): Rules;
  getProjectile(name: string): ArtProjectileRules;
}

export interface ArtIni {
  getSection(name: string): IniSection | undefined;
}

export interface ArtMapFile {
  getSection(name: string): IniSection | undefined;
}

export interface ArtLogger {
  debug(message: string): void;
}

type ArtObject = InstanceType<typeof ObjectArtModule.ObjectArt>;
type ArtObjectConstructor = {
  new (objectType: ObjectType, rules: ArtObjectRules, artSection: IniSection): ArtObject;
  factory(objectType: ObjectType, rules: ArtObjectRules, artIni: ArtIni, artSection: IniSection): ArtObject;
};

const ObjectArt = ObjectArtModule.ObjectArt as ArtObjectConstructor;
const ObjectRules = ObjectRulesModule.ObjectRules as new (
  objectType: ObjectType,
  ini: IniSection,
  index?: number,
  generalRules?: unknown,
) => ArtObjectRules;

let __export_Art: typeof i;
class i<Rules extends ArtObjectRules = ArtObjectRules> {
  rules: ArtRules<Rules>;
  artIni: ArtIni;
  mapFile: ArtMapFile | undefined;
  logger: ArtLogger | undefined;
  objectArt: Map<ObjectType, Map<string, ArtObject>>;

  constructor(
    rules: ArtRules<Rules>,
    artIni: ArtIni,
    mapFile: ArtMapFile | undefined,
    logger: ArtLogger | undefined,
  ) {
    ((this.rules = rules),
      (this.artIni = artIni),
      (this.mapFile = mapFile),
      (this.logger = logger),
      (this.objectArt = new Map()),
      this.parse());
  }

  hasObject(name: string, objectType: ObjectType): boolean | undefined {
    return this.objectArt.get(objectType)?.has(name);
  }

  getObject(name: string, objectType: ObjectType): ArtObject {
    if (!name) throw new Error(`Must specify an art name for type "${ObjectType[objectType]}"`);
    const objectArt = this.objectArt.get(objectType)?.get(name);
    if (objectArt) return objectArt;
    this.logger?.debug(`Missing art for object "${name}"`);
    const artSection = this.artIni.getSection(name) ?? new IniSection(name);
    return new ObjectArt(
      objectType,
      this.rules.hasObject(name, objectType)
        ? this.rules.getObject(name, objectType)
        : new ObjectRules(objectType, new IniSection(name)),
      artSection,
    );
  }

  getAnimation(name: string): ArtObject {
    return this.getObject(name, ObjectType.Animation);
  }

  getProjectile(name: string): ArtObject {
    const projectileRules = this.rules.getProjectile(name);
    const imageName = projectileRules.imageName;
    let artSection = this.artIni.getSection(imageName);
    if (!artSection) {
      (this.logger?.debug(`Image ${imageName} (Projectile: ${name}) has no section in art.ini`),
        (artSection = new IniSection(imageName)));
    }
    return ObjectArt.factory(projectileRules.type, projectileRules, this.artIni, artSection);
  }

  getIni(): ArtIni {
    return this.artIni;
  }

  parse(): void {
    this.rules.allObjectRules.forEach((rules, objectType) => {
      const artByName = new Map<string, ArtObject>();
      (this.objectArt.set(objectType, artByName),
        rules.forEach((rules) => {
          let artSection = this.artIni.getSection(rules.imageName);
          const unitSection = this.artIni.getSection(rules.name);
          const mergedArtSection = this.applyUnitMapOverrides(rules, this.mapFile, unitSection, artSection);
          mergedArtSection
            ? artByName.set(rules.name, ObjectArt.factory(rules.type, rules, this.artIni, mergedArtSection))
            : this.logger?.debug(`${ObjectType[rules.type]} "${rules.name}" has no art section "${rules.imageName}"`);
        }));
    });
    const animations: Array<[ObjectType, Set<string>]> = [[ObjectType.Animation, this.rules.animationNames]];
    animations.forEach(([objectType, names]) => {
      const artByName = new Map<string, ArtObject>();
      (this.objectArt.set(objectType, artByName),
        names.forEach((name) => {
          const artSection = this.artIni.getSection(name);
          artSection
            ? (artByName.set(name, new ObjectArt(objectType, new ObjectRules(objectType, new IniSection(name)), artSection)),
              void 0)
            : this.logger?.debug(ObjectType[objectType] + ` "${name}" has no art section`);
        }));
    });
  }

  applyUnitMapOverrides(
    rules: Rules,
    mapFile: ArtMapFile | undefined,
    unitSection: IniSection | undefined,
    artSection: IniSection | undefined,
  ): IniSection | undefined {
    if (
      [ObjectType.Infantry, ObjectType.Vehicle, ObjectType.Aircraft].includes(rules.type) &&
      !!mapFile?.getSection(rules.name)?.getString('Image') &&
      unitSection
    ) {
      const mergedSection = unitSection.clone();
      (artSection?.entries.forEach((value, key) => {
        mergedSection.set(key, value);
      }),
        (artSection = mergedSection),
        this.logger?.debug(
          `${ObjectType[rules.type]} "${rules.name}": ` + `Using merged art sections ${rules.name} and ${rules.imageName}`,
        ));
    }
    return artSection;
  }
}
__export_Art = i;
export { __export_Art as Art };
