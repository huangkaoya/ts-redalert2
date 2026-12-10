import type { TargetObject, TargetTile, TargetTileOccupation } from '../../../../game/Target';
import type { OrderFeedbackType } from '../../../../game/order/OrderFeedbackType';
import type { OrderType } from '../../../../game/order/OrderType';
import type { Target } from '../../../../game/Target';

export interface DefaultActionFactoryPlayer {
  isObserver: boolean;
  isControlledBy(controller: DefaultActionFactoryPlayer | undefined): boolean;
}

export interface DefaultActionObject extends TargetObject {
  owner: DefaultActionFactoryPlayer;
  rules: {
    leadershipRating: number;
    selectable: boolean;
    spawned: boolean;
    voiceAttack?: string | number;
    voiceCapture?: string | number;
    voiceEnter?: string | number;
    voiceMove?: string | number;
    voiceSpecialAttack?: string | number;
  };
  disguiseTrait?: {
    hasTerrainDisguise(): boolean;
  };
  warpedOutTrait: {
    isActive(): boolean;
  };
  isInfantry(): boolean;
  isTechno(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
}

export interface DefaultActionFactoryGame {
  alliances: {
    haveSharedIntel(first: DefaultActionFactoryPlayer, second: DefaultActionFactoryPlayer): boolean;
  };
  areFriendly(first: DefaultActionObject, second: DefaultActionObject): boolean;
}

export interface DefaultActionFactoryMap {
  tileOccupation: TargetTileOccupation;
}

export interface DefaultActionHoveredObject {
  entity?: {
    highlight?(): void;
  };
  gameObject?: DefaultActionObject;
  tile: TargetTile;
}

export interface DefaultActionKeyboardModifiers {
  altKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
}

export interface DefaultActionRenderer {
  setPosition(position: ThreeVector3Like): void;
}

export interface DefaultActionRenderableManager {
  createTransientAnim(anim: unknown, update: (renderable: DefaultActionRenderer) => void): unknown;
}

export interface DefaultActionAudioVisualRules {
  moveFlash: unknown;
}

export interface DefaultActionOrderEvent {
  feedbackType: OrderFeedbackType;
  feedbackUnit: DefaultActionObject | undefined;
  orderType: OrderType;
  target: InstanceType<typeof Target>;
  terminal: boolean;
}
