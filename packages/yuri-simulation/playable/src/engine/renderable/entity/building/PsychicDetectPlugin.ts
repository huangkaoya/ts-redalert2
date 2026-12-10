import * as __dep0 from '../../fx/DetectionLineFx';
import type { ValueRef } from '../../../../util/ValueRef';
import type { PsychicDetectionLine, PsychicDetectorPlayer } from '../../../../game/gameobject/trait/PsychicDetectorTrait';

interface PsychicDetectionGameObject {
  owner: PsychicDetectorPlayer;
}

interface PsychicDetectionTrait {
  detectionLines: PsychicDetectionLine[];
}

interface DetectionLineEffect {
  color: ThreeColorLike;
  sourcePos: ThreeVector3Like;
  targetPos: ThreeVector3Like;
  needsUpdate: boolean;
  remove(): void;
  dispose(): void;
}

interface PsychicDetectionRenderableManager {
  addEffect(effect: DetectionLineEffect): void;
}

type DetectionLineEffectConstructor = new (
  camera: unknown,
  sourcePosition: ThreeVector3Like,
  targetPosition: ThreeVector3Like,
  color: ThreeColorLike,
  renderOrder: number,
) => DetectionLineEffect;

const DetectionLineFx = __dep0.DetectionLineFx as DetectionLineEffectConstructor;

let __export_PsychicDetectPlugin: typeof i;
class i {
  gameObject: PsychicDetectionGameObject;
  psychicDetectorTrait: PsychicDetectionTrait;
  localPlayer: ValueRef<PsychicDetectorPlayer | undefined>;
  camera: unknown;
  lineEffects: Map<string, DetectionLineEffect>;
  renderableManager: PsychicDetectionRenderableManager | undefined;
  lastDetectionLines: PsychicDetectionLine[] | undefined;

  constructor(
    gameObject: PsychicDetectionGameObject,
    psychicDetectorTrait: PsychicDetectionTrait,
    localPlayer: ValueRef<PsychicDetectorPlayer | undefined>,
    camera: unknown,
  ) {
    ((this.gameObject = gameObject),
      (this.psychicDetectorTrait = psychicDetectorTrait),
      (this.localPlayer = localPlayer),
      (this.camera = camera),
      (this.lineEffects = new Map()));
  }
  onCreate(renderableManager: PsychicDetectionRenderableManager): void {
    this.renderableManager = renderableManager;
  }
  update(): void {
    if (this.localPlayer.value === this.gameObject.owner) {
      const detectionLines = this.psychicDetectorTrait.detectionLines;
      const linesChanged = detectionLines !== this.lastDetectionLines;
      this.lastDetectionLines = detectionLines;
      const lines = detectionLines.map((line) => ({
        hash: line.source.id + '_' + (line.target.obj?.id ?? line.target.tile.id),
        line,
      }));
      if (linesChanged) {
        for (const hash of this.lineEffects.keys())
          lines.find(({ hash: activeHash }) => activeHash === hash) ||
            (this.disposeLine(this.lineEffects.get(hash)!), this.lineEffects.delete(hash));
        for (const { line, hash } of lines)
          if (!this.lineEffects.has(hash)) {
            const sourcePosition = line.source.position.worldPosition.clone();
            const targetPosition = line.target.getWorldCoords().clone();
            const color = new THREE.Color(line.source.owner.color.asHex());
            const effect = new DetectionLineFx(this.camera, sourcePosition, targetPosition, color, 1e6);
            (this.lineEffects.set(hash, effect), this.renderableManager!.addEffect(effect));
          }
      }
      for (const { line, hash } of lines) {
        const effect = this.lineEffects.get(hash);
        if (!effect) throw new Error('Line hash should have been found');
        const sourcePosition = line.source.position.worldPosition.clone();
        const targetPosition = line.target.getWorldCoords().clone();
        const color = new THREE.Color(line.source.owner.color.asHex());
        (effect.color.equals(color) || (effect.color.copy(color), (effect.needsUpdate = !0)),
          effect.sourcePos.equals(sourcePosition) || (effect.sourcePos.copy(sourcePosition), (effect.needsUpdate = !0)),
          effect.targetPos.equals(targetPosition) || (effect.targetPos.copy(targetPosition), (effect.needsUpdate = !0)));
      }
    } else this.lineEffects.forEach((e) => this.disposeLine(e));
  }
  onRemove(): void {
    ((this.renderableManager = void 0), this.dispose());
  }
  dispose(): void {
    this.lineEffects.forEach((e) => this.disposeLine(e));
  }
  disposeLine(effect: DetectionLineEffect): void {
    (effect.remove(), effect.dispose());
  }
}
__export_PsychicDetectPlugin = i;
export { __export_PsychicDetectPlugin as PsychicDetectPlugin };
