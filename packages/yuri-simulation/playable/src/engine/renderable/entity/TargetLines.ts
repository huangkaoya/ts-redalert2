import { Coords } from '../../../game/Coords';
import { cloneConfig, configHasTarget, configsAreEqual } from '../../../game/gameobject/task/system/TargetLinesConfig';
import { ZoneType } from '../../../game/gameobject/unit/ZoneType';
import type { ValueRef } from '../../../util/ValueRef';
import type { TargetLineConfig, TargetLinePlayer, TargetLineSelection, TargetLineUnit } from './TargetLinesTypes';

interface TargetLineGeometry {
  dispose(): void;
  vertices: ThreeVector3Like[];
  verticesNeedUpdate: boolean;
}

interface TargetLineMaterial { dispose(): void; }

interface TargetLineObject extends ThreeObject3DLike {
  name: string;
  renderOrder: number;
}

interface TargetLine extends TargetLineObject { geometry: TargetLineGeometry; }

interface TargetLineHead extends TargetLineObject {
  position: ThreeVector3Like;
  setRotationFromQuaternion(quaternion: unknown): void;
}

interface UnitLineObjects {
  destLineHead: TargetLineHead;
  line: TargetLine;
  root: TargetLineObject;
  srcLineHead: TargetLineHead;
}

interface TargetLinesThreeRuntime {
  Geometry: new () => TargetLineGeometry;
  Line: new (geometry: TargetLineGeometry, material: TargetLineMaterial) => TargetLine;
  LineBasicMaterial: new (parameters: { color: number; transparent: boolean; depthTest: boolean; depthWrite: boolean }) => TargetLineMaterial;
  Mesh: new (geometry: TargetLineGeometry, material: TargetLineMaterial) => TargetLineHead;
  MeshBasicMaterial: new (parameters: { color: number; transparent: boolean; depthTest: boolean; depthWrite: boolean }) => TargetLineMaterial;
  Object3D: new () => TargetLineObject;
  PlaneGeometry: new (width: number, height: number) => TargetLineGeometry;
  Quaternion: new () => { setFromEuler(euler: unknown): unknown };
}

const ThreeRuntime = THREE as never as TargetLinesThreeRuntime;

export class TargetLines {
  private readonly unitPaths = new Map<TargetLineUnit, TargetLineConfig | undefined>();
  private readonly unitLines = new Map<TargetLineUnit, UnitLineObjects>();
  private readonly lineHeadGeometry = new ThreeRuntime.PlaneGeometry(3 * Coords.ISO_WORLD_SCALE, 3 * Coords.ISO_WORLD_SCALE);
  private obj: TargetLineObject | undefined;
  private attackLineMaterial: TargetLineMaterial | undefined;
  private moveLineMaterial: TargetLineMaterial | undefined;
  private attackLineHeadMaterial: TargetLineMaterial | undefined;
  private moveLineHeadMaterial: TargetLineMaterial | undefined;
  private selectionHash: unknown;
  private showStart: number | undefined;

  constructor(
    private currentPlayer: TargetLinePlayer | undefined,
    private unitSelection: TargetLineSelection,
    private camera: { rotation: unknown },
    private debugPaths: ValueRef<boolean>,
    private enabled: ValueRef<boolean>,
  ) {}

  create3DObject(): void {
    if (this.obj) return;
    const object = this.obj = new ThreeRuntime.Object3D();
    object.name = 'target_lines';
    object.matrixAutoUpdate = false;
    this.attackLineMaterial = new ThreeRuntime.LineBasicMaterial({ color: 11337728, transparent: true, depthTest: false, depthWrite: false });
    this.moveLineMaterial = new ThreeRuntime.LineBasicMaterial({ color: 43520, transparent: true, depthTest: false, depthWrite: false });
    this.attackLineHeadMaterial = new ThreeRuntime.MeshBasicMaterial({ color: 11337728, transparent: true, depthTest: false, depthWrite: false });
    this.moveLineHeadMaterial = new ThreeRuntime.MeshBasicMaterial({ color: 43520, transparent: true, depthTest: false, depthWrite: false });
  }

  get3DObject(): TargetLineObject | undefined { return this.obj; }

  forceShow(): void { this.selectionHash = undefined; }

  update(time: number): void {
    this.obj!.visible = this.enabled.value;
    if (!this.enabled.value) return;
    const selectionHash = this.unitSelection.getHash();
    if (this.selectionHash === undefined || this.selectionHash !== selectionHash) {
      this.selectionHash = selectionHash;
      this.hideAllLines();
      this.unitPaths.clear();
      this.disposeUnitLines();
      this.unitSelection.getSelectedUnits().forEach((unit) => {
        if (!unit.isUnit() || (this.currentPlayer && !unit.owner.isControlledBy(this.currentPlayer))) return;
        this.unitPaths.set(unit, cloneConfig(unit.unitOrderTrait.targetLinesConfig));
        this.updateLines(unit);
        if (unit.zone !== ZoneType.Air && !configHasTarget(unit.unitOrderTrait.targetLinesConfig)) return;
        this.showLines(unit, time);
      });
      return;
    }
    let changed = false;
    this.unitSelection.getSelectedUnits().forEach((unit) => {
      if (!unit.isUnit() || (this.currentPlayer && !unit.owner.isControlledBy(this.currentPlayer))) return;
      const config = unit.unitOrderTrait.targetLinesConfig;
      if (!this.unitPaths.has(unit) || !configsAreEqual(this.unitPaths.get(unit), config)) {
        if (!config?.isRecalc) {
          this.unitPaths.set(unit, cloneConfig(config));
          changed = true;
          this.updateLines(unit);
          if (configHasTarget(config)) this.showLines(unit, time);
        }
      }
      const lines = this.unitLines.get(unit);
      const source = unit.position.worldPosition;
      if (!lines) return;
      const sourceChanged = !source.equals(lines.srcLineHead.position);
      const target = config?.target?.position.worldPosition;
      const targetChanged = target && !target.equals(lines.destLineHead.position);
      if (!sourceChanged && !targetChanged) return;
      lines.line.geometry.verticesNeedUpdate = true;
      if (sourceChanged) {
        lines.line.geometry.vertices[lines.line.geometry.vertices.length - 1]!.copy(source);
        lines.srcLineHead.position.copy(source);
        lines.srcLineHead.updateMatrix();
      }
      if (target && targetChanged) {
        lines.line.geometry.vertices[0]!.copy(target);
        lines.destLineHead.position.copy(target);
        lines.destLineHead.updateMatrix();
      }
    });
    if (changed) return;
    if (this.showStart !== undefined && 1000 <= time - this.showStart) this.hideAllLines();
  }

  private showLines(unit: TargetLineUnit, time: number): void {
    this.showStart = time;
    this.unitLines.get(unit)!.root.visible = true;
  }

  private hideAllLines(): void {
    this.showStart = undefined;
    this.unitLines.forEach((line) => { line.root.visible = false; });
  }

  private updateLines(unit: TargetLineUnit): void {
    let config = unit.unitOrderTrait.targetLinesConfig;
    if (!config || !configHasTarget(config)) {
      if (unit.zone !== ZoneType.Air) {
        const previous = this.unitLines.get(unit);
        if (previous) {
          this.obj?.remove(previous.root);
          this.disposeLineObjects(previous);
          this.unitLines.delete(unit);
        }
        return;
      }
      config = { pathNodes: [{ tile: unit.tile, onBridge: undefined }, { tile: unit.tile, onBridge: undefined }] };
    }
    const geometry = new ThreeRuntime.Geometry();
    let pathNodes = config.pathNodes;
    if (pathNodes.length) {
      if (!this.debugPaths.value) pathNodes = [pathNodes[0]!, pathNodes[pathNodes.length - 1]!];
      pathNodes.forEach((node) => {
        geometry.vertices.push(Coords.tile3dToWorld(node.tile.rx + 0.5, node.tile.ry + 0.5, node.tile.z + (node.onBridge?.tileElevation ?? 0)));
      });
      geometry.vertices[geometry.vertices.length - 1]!.copy(unit.position.worldPosition);
    } else {
      geometry.vertices.push(config.target!.position.worldPosition, unit.position.worldPosition);
    }
    const attack = !!config.isAttack;
    const material = attack ? this.attackLineMaterial! : this.moveLineMaterial!;
    const line = new ThreeRuntime.Line(geometry, material);
    line.matrixAutoUpdate = false;
    const sourceLineHead = this.createLineHead(attack);
    sourceLineHead.position.copy(geometry.vertices[geometry.vertices.length - 1]!);
    sourceLineHead.matrixAutoUpdate = false;
    sourceLineHead.updateMatrix();
    const destLineHead = this.createLineHead(attack);
    destLineHead.position.copy(geometry.vertices[0]!);
    destLineHead.matrixAutoUpdate = false;
    destLineHead.updateMatrix();
    line.renderOrder = sourceLineHead.renderOrder = destLineHead.renderOrder = 1e6;
    const root = new ThreeRuntime.Object3D();
    root.matrixAutoUpdate = false;
    root.visible = false;
    root.add(line);
    root.add(sourceLineHead);
    root.add(destLineHead);
    const previous = this.unitLines.get(unit);
    if (previous) {
      this.obj?.remove(previous.root);
      this.disposeLineObjects(previous);
    }
    this.unitLines.set(unit, { root, line, srcLineHead: sourceLineHead, destLineHead });
    this.obj?.add(root);
  }

  private createLineHead(attack: boolean): TargetLineHead {
    const mesh = new ThreeRuntime.Mesh(this.lineHeadGeometry, attack ? this.attackLineHeadMaterial! : this.moveLineHeadMaterial!);
    mesh.setRotationFromQuaternion(new ThreeRuntime.Quaternion().setFromEuler(this.camera.rotation));
    return mesh;
  }

  private disposeUnitLines(): void {
    [...this.unitLines.values()].forEach((line) => this.disposeLineObjects(line));
    this.unitLines.clear();
  }

  private disposeLineObjects(lines: UnitLineObjects): void { lines.line.geometry.dispose(); }

  dispose(): void {
    this.disposeUnitLines();
    this.attackLineMaterial?.dispose();
    this.attackLineHeadMaterial?.dispose();
    this.moveLineMaterial?.dispose();
    this.moveLineHeadMaterial?.dispose();
    this.lineHeadGeometry.dispose();
  }
}
