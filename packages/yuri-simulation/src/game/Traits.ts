import type { NotificationSymbols } from './trait/interface/NotificationSymbols';

export interface Trait {
  dispose?(): void;
  debugGetState?(): unknown;
  getHash?(): number;
}

export interface TraitConstructor<TraitType extends Trait> {
  new (...args: never[]): TraitType;
}

export type TraitContract = NotificationSymbols<string>;
export type TraitSelector<TraitType extends Trait> = TraitConstructor<TraitType> | TraitContract;

class TraitsImpl {
  allTraits: Trait[];
  traitsByTypeCache: Map<TraitSelector<Trait>, Trait[]>;

  constructor() {
    ((this.allTraits = []), (this.traitsByTypeCache = new Map()));
  }

  add(trait: Trait | object): void {
    (this.allTraits.push(trait as Trait), this.traitsByTypeCache.clear());
  }

  addToFront(trait: Trait | object): void {
    (this.allTraits.unshift(trait as Trait), this.traitsByTypeCache.clear());
  }

  remove(trait: Trait): void {
    const index = this.allTraits.indexOf(trait);
    -1 !== index && (this.allTraits.splice(index, 1), this.traitsByTypeCache.clear());
  }

  filter<TraitType extends Trait>(selector: TraitSelector<TraitType>): TraitType[] {
    let traits = this.traitsByTypeCache.get(selector as TraitSelector<Trait>) as TraitType[] | undefined;
    return (
      traits ||
        ((traits =
          'function' == typeof selector
            ? this.allTraits.filter((trait): trait is TraitType => trait instanceof selector)
            : this.allTraits.filter((trait): trait is TraitType => this.traitImplements(trait, selector))),
        this.traitsByTypeCache.set(selector as TraitSelector<Trait>, traits)),
      traits
    );
  }

  get<TraitType extends Trait>(selector: TraitSelector<TraitType>): TraitType {
    const trait = this.find(selector);
    if (!trait) throw new Error('No matching trait found');
    return trait;
  }

  find<TraitType extends Trait>(selector: TraitSelector<TraitType>): TraitType | undefined {
    return this.filter(selector)[0];
  }

  getAll(): Trait[] {
    return this.allTraits;
  }

  traitImplements(trait: Trait, contract: TraitContract): boolean {
    for (const propertyName of Object.getOwnPropertyNames(contract))
      if (void 0 === (trait as Record<PropertyKey, unknown>)[contract[propertyName]]) return !1;
    return !0;
  }

  clear(): void {
    ((this.allTraits.length = 0), this.traitsByTypeCache.clear());
  }

  dispose(): void {
    (this.getAll().forEach((trait) => trait.dispose?.()), this.clear());
  }
}

/** Typed collection used by Game / GameObject — producers assign `new Traits()` without castBridge. */
export const Traits: typeof TraitsImpl = TraitsImpl;
export type Traits = TraitsImpl;
