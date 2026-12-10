import * as objectTypeModule from '../engine/type/ObjectType';

interface ObjectTypeEnum {
  Building: number;
  Vehicle: number;
  Infantry: number;
  Aircraft: number;
  Terrain: number;
  Smudge: number;
  Overlay: number;
}

const ObjectType = objectTypeModule.ObjectType as ObjectTypeEnum;
type ObjectTypeValue = ObjectTypeEnum[keyof ObjectTypeEnum];

export interface MapCoords {
  rx: number;
  ry: number;
}

export interface NamedMapObject extends MapCoords {
  name: string;
}

export interface TechnoMapObject extends NamedMapObject {
  owner: string;
  health: number;
  tag?: string;
  direction?: number;
  veterancy?: number;
  onBridge?: boolean;
  mission?: string;
  group?: number;
  recruitable?: boolean;
  aiRecruitable?: boolean;
}

export class MapObject {
  constructor(public type: ObjectTypeValue) {}

  isStructure(): this is Structure {
    return this.type === ObjectType.Building;
  }

  isVehicle(): this is Vehicle {
    return this.type === ObjectType.Vehicle;
  }

  isInfantry(): this is Infantry {
    return this.type === ObjectType.Infantry;
  }

  isAircraft(): this is Aircraft {
    return this.type === ObjectType.Aircraft;
  }

  isTerrain(): this is Terrain {
    return this.type === ObjectType.Terrain;
  }

  isSmudge(): this is Smudge {
    return this.type === ObjectType.Smudge;
  }

  isOverlay(): this is Overlay {
    return this.type === ObjectType.Overlay;
  }

  isNamed(): this is MapObject & NamedMapObject {
    return 'name' in this;
  }

  isTechno(): this is MapObject & TechnoMapObject {
    return 'health' in this;
  }
}

class NamedObject extends MapObject implements NamedMapObject {
  name!: string;
  rx!: number;
  ry!: number;
}

class TechnoObject extends NamedObject implements TechnoMapObject {
  owner!: string;
  health!: number;
  tag?: string;
  direction?: number;
  veterancy?: number;
  onBridge?: boolean;
  mission?: string;
  group?: number;
  recruitable?: boolean;
  aiRecruitable?: boolean;
}

export class Structure extends TechnoObject {
  poweredOn!: boolean;

  constructor() {
    super(ObjectType.Building);
  }
}

export class Vehicle extends TechnoObject {
  constructor() {
    super(ObjectType.Vehicle);
  }
}

export class Infantry extends TechnoObject {
  subCell!: number;

  constructor() {
    super(ObjectType.Infantry);
  }
}

export class Aircraft extends TechnoObject {
  constructor() {
    super(ObjectType.Aircraft);
  }
}

export class Terrain extends NamedObject {
  constructor() {
    super(ObjectType.Terrain);
  }
}

export class Smudge extends NamedObject {
  constructor() {
    super(ObjectType.Smudge);
  }
}

export class Overlay extends MapObject implements MapCoords {
  id!: number;
  value!: number;
  rx!: number;
  ry!: number;

  constructor() {
    super(ObjectType.Overlay);
  }
}
