import { IniSection } from '../../../../data/IniSection';
import { ObjectType } from '../../../type/ObjectType';
import { AnimationType } from './AnimationType';
import { BuildingAnimData } from './BuildingAnimData';

let __export_BuildingAnimArtProps: typeof r;
type BuildingAnimationData = InstanceType<typeof BuildingAnimData>;

interface AnimationArt {
  art: IniSection;
  translucent: boolean | undefined;
  translucency: number | undefined;
}

interface AnimationArtLookup {
  hasObject(name: string, type: ObjectType.Animation): boolean | undefined;
  getObject(name: string, type: ObjectType.Animation): AnimationArt;
}

const animationKeys = new Map<AnimationType, string[]>([
  [AnimationType.IDLE, ['IdleAnim']],
  [AnimationType.PRODUCTION, ['ProductionAnim']],
  [AnimationType.SUPER, ['SuperAnim', 'SuperAnimTwo', 'SuperAnimThree', 'SuperAnimFour']],
  [AnimationType.ACTIVE, ['ActiveAnim', 'ActiveAnimTwo', 'ActiveAnimThree', 'ActiveAnimFour']],
  [AnimationType.SPECIAL, ['SpecialAnim', 'SpecialAnimTwo', 'SpecialAnimThree', 'SpecialAnimFour']],
  [AnimationType.FACTORY_DEPLOYING, ['DeployingAnim', 'UnderDoorAnim']],
  [AnimationType.FACTORY_ROOF_DEPLOYING, ['RoofDeployingAnim', 'UnderRoofDoorAnim']],
  [AnimationType.BUILDUP, ['Buildup']],
  [AnimationType.UNBUILD, ['Buildup']],
]);

class r {
  private readonly animsByType = new Map<AnimationType, BuildingAnimationData[]>();

  read(section: IniSection, art: AnimationArtLookup): void {
    animationKeys.forEach((keys, type) => {
      const anims: BuildingAnimationData[] = [];
      keys.forEach((key) => {
        const name = section.getString(key);
        if (!name) return;
        const data = new BuildingAnimData();
        data.name = name;
        data.type = type;
        let animationArt: IniSection | undefined;
        let objectArt: AnimationArt | undefined;
        if (art.hasObject(name, ObjectType.Animation)) {
          objectArt = art.getObject(name, ObjectType.Animation);
          animationArt = objectArt.art;
        }
        if (type === AnimationType.BUILDUP || type === AnimationType.UNBUILD) {
          animationArt = animationArt ? animationArt.clone() : new IniSection(name);
          if (!animationArt.has('Shadow')) animationArt.set('Shadow', 'yes');
          if (type === AnimationType.UNBUILD) animationArt.set('Reverse', 'yes');
        } else if (!animationArt) {
          throw new Error(`Missing building anim section "${name}"`);
        }
        data.art = animationArt;
        data.pauseWhenUnpowered = section.getBool(key + 'Powered', true);
        data.showWhenUnpowered = !section.getBool(key + 'PoweredLight', false);
        const damagedName = section.getString(key + 'Damaged');
        if (damagedName && art.hasObject(damagedName, ObjectType.Animation)) {
          data.damagedArt = art.getObject(damagedName, ObjectType.Animation).art;
        }
        const garrisonedName = section.getString(key + 'Garrisoned');
        if (garrisonedName && art.hasObject(garrisonedName, ObjectType.Animation)) {
          data.garrisonedArt = art.getObject(garrisonedName, ObjectType.Animation).art;
        }
        data.offset = { x: section.getNumber(key + 'X'), y: section.getNumber(key + 'Y') };
        data.image = animationArt.getString('Image') || name;
        data.flat = key === 'UnderDoorAnim' || key === 'UnderRoofDoorAnim' || animationArt.getBool('Flat');
        // Tank bunker walls (and other SPECIAL/ACTIVE layers) need ZAdjust/YSort
        // so front/back halves interleave around a docked unit (artmd NATBNK).
        data.zAdjust = section.getNumber(key + 'ZAdjust');
        data.ySort = section.getNumber(key + 'YSort');
        if (objectArt) {
          data.translucent = objectArt.translucent;
          data.translucency = objectArt.translucency;
        }
        anims.push(data);
      });
      this.animsByType.set(type, anims);
    });
  }

  getByType(type: AnimationType): BuildingAnimationData[] {
    const anims = this.animsByType.get(type);
    if (!anims) throw new Error(`Animation type "${AnimationType[type]}" has no data`);
    return anims;
  }

  getAll(): Map<AnimationType, BuildingAnimationData[]> {
    return this.animsByType;
  }
}

__export_BuildingAnimArtProps = r;
export { __export_BuildingAnimArtProps as BuildingAnimArtProps };
