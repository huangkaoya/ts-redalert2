import type { IniSection } from '../IniSection';

export class SpecialFlags {
  initialVeteran = false;
  destroyableBridges = true;

  read(section: IniSection): this {
    this.initialVeteran = section.getBool('InitialVeteran');
    this.destroyableBridges = section.getBool('DestroyableBridges', true);
    return this;
  }
}
