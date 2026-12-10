import * as MindControlLinkFxModule from '../../fx/MindControlLinkFx';
import type { ValueRef } from '../../../../util/ValueRef';
import type { SharedIntelAlliance } from './EntityPluginTypes';

interface MindControlLinkPlayer {
  color: {
    asHex(): number | string;
  };
}

interface MindControlLinkTarget {
  mindControllableTrait?: { isCaptureLinkFlashing?(currentTick: number): boolean };
  position: {
    worldPosition: ThreeVector3Like;
  };
}

interface MindControlLinkController {
  isDestroyed: boolean;
  isCrashing: boolean;
  owner: MindControlLinkPlayer;
  mindControllerTrait?: {
    getTargets(): MindControlLinkTarget[];
  };
}

interface MindControlLinkSource extends MindControlLinkTarget, MindControlLinkController {
  rules: { openTopped?: boolean };
  transportTrait?: { units: readonly MindControlLinkController[] };
}

interface MindControlLinkSelectionModel {
  isSelected(): boolean;
}

interface MindControlLinkEffect {
  removeAndDispose(): void;
  updateEndpoints(source: ThreeVector3Like, target: ThreeVector3Like): void;
}

interface MindControlLinkRenderableManager {
  addEffect(effect: MindControlLinkEffect): void;
}

type MindControlLinkEffectConstructor = new (
  source: ThreeVector3Like,
  target: ThreeVector3Like,
  color: ThreeColorLike,
  heightTiles: number,
) => MindControlLinkEffect;

const MindControlLinkFx = MindControlLinkFxModule.MindControlLinkFx as MindControlLinkEffectConstructor;

let __export_MindControlLinkPlugin: typeof i;
class i {
  source: MindControlLinkSource;
  selectionModel: MindControlLinkSelectionModel;
  alliances: SharedIntelAlliance<MindControlLinkPlayer, MindControlLinkPlayer>;
  viewer: ValueRef<MindControlLinkPlayer | undefined>;
  links: Map<MindControlLinkTarget, MindControlLinkEffect>;
  renderableManager: MindControlLinkRenderableManager | undefined;

  constructor(
    source: MindControlLinkSource,
    selectionModel: MindControlLinkSelectionModel,
    alliances: SharedIntelAlliance<MindControlLinkPlayer, MindControlLinkPlayer>,
    viewer: ValueRef<MindControlLinkPlayer | undefined>,
    private readonly getCurrentTick: () => number = () => 0,
    private readonly isTargetSelected: (target: MindControlLinkTarget) => boolean = () => false,
  ) {
    ((this.source = source),
      (this.selectionModel = selectionModel),
      (this.alliances = alliances),
      (this.viewer = viewer),
      (this.links = new Map()));
  }

  onCreate(renderableManager: MindControlLinkRenderableManager): void {
    this.renderableManager = renderableManager;
  }

  update(): void {
    if (!this.renderableManager || this.source.isDestroyed || this.source.isCrashing) {
      this.disposeLinks();
      return;
    }
    const currentTick = this.getCurrentTick();
    const sourceSelected = this.selectionModel.isSelected();
    const viewer = this.viewer.value;
    const targets = new Map<MindControlLinkTarget, MindControlLinkPlayer>();
    const collectTargets = (controller: MindControlLinkController): void => {
      if (controller.isDestroyed || controller.isCrashing || !controller.mindControllerTrait) return;
      const sharesIntel = !viewer || this.alliances.haveSharedIntel(controller.owner, viewer);
      for (const target of controller.mindControllerTrait.getTargets()) {
        if ((sharesIntel && (sourceSelected || this.isTargetSelected(target))) ||
          target.mindControllableTrait?.isCaptureLinkFlashing?.(currentTick)) {
          targets.set(target, controller.owner);
        }
      }
    };
    collectTargets(this.source);
    // A passenger is unspawned while aboard. Its own manager still owns the
    // captures, with a visible line anchored to the moving transport.
    if (this.source.rules.openTopped && this.source.transportTrait) {
      for (const passenger of this.source.transportTrait.units) collectTargets(passenger);
    }
    for (const [target, effect] of this.links) {
      if (targets.has(target)) continue;
      effect.removeAndDispose();
      this.links.delete(target);
    }
    if (!targets.size) return;
    const sourcePosition = this.source.position.worldPosition.clone();
    for (const [target, owner] of targets) {
      const targetPosition = target.position.worldPosition.clone();
      let effect = this.links.get(target);
      if (!effect) {
        effect = new MindControlLinkFx(sourcePosition, targetPosition, new THREE.Color(owner.color.asHex()), 2);
        this.links.set(target, effect);
        this.renderableManager.addEffect(effect);
      }
      effect.updateEndpoints(sourcePosition, targetPosition);
    }
  }

  onRemove(): void {
    ((this.renderableManager = void 0), this.disposeLinks());
  }

  onViewportLeave(): void { this.onRemove(); }

  dispose(): void {
    this.disposeLinks();
  }

  disposeLinks(): void {
    (this.links.forEach((effect) => effect.removeAndDispose()), this.links.clear());
  }
}
__export_MindControlLinkPlugin = i;
export { __export_MindControlLinkPlugin as MindControlLinkPlugin };
