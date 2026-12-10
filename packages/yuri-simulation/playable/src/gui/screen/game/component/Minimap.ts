import * as i from '../../../UiObject';
import * as n from '../../../../engine/gfx/SpriteUtils';
import * as a from '../../../../util/geometry';
import { MinimapRenderer } from '../../../../engine/renderable/entity/map/MinimapRenderer';
import { MapTileIntersectHelper } from '../../../../engine/util/MapTileIntersectHelper';
import * as l from '../../../../engine/IsoCoords';
import * as s from '../../../../util/disposable/CompositeDisposable';
import * as c from '../../../../util/event';
import * as h from '../../../../game/event/EventType';
import { MinimapPing as MinimapPingClass } from './MinimapPing';
import * as d from '../../../../game/rules/general/RadarRules';
import {
  MinimapModel,
  type MinimapModelAlliances,
  type MinimapModelParadropRules,
  type MinimapModelPlayer,
  type MinimapModelShroud,
  type MinimapModelTileOccupation,
  type MinimapModelTiles,
} from '../../../../engine/renderable/entity/map/MinimapModel';
import * as p from '../../../../game/GameSpeed';
import type { UiObjectChild } from '../../../UiObject';
import type { EventLike } from '../../../../util/event';
import type { MinimapColorModel, MinimapMap as RendererMinimapMap, MinimapTile as RendererMinimapTile } from '../../../../engine/renderable/entity/map/MinimapTypes';

interface Size {
  height: number;
  width: number;
}

interface Viewport extends Point2, Size {}

interface MinimapTile extends RendererMinimapTile {
  dx: number;
  dy: number;
}

interface MinimapGameObject {
  isBuilding(): boolean;
  isSpawned: boolean;
  rules: { leaveRubble?: boolean };
  tile: MinimapTile;
}

interface MinimapTileUpdate {
  tiles: MinimapTile[];
}

interface MinimapShroudUpdate {
  coords: Point2[];
  type: string;
}

interface MinimapShroud extends MinimapModelShroud<MinimapTile> {
  findTilesAtShroudCoords(coords: Point2, tiles: MinimapTileCollection): Iterable<MinimapTile>;
  onChange: EventLike<MinimapShroudUpdate, MinimapShroud>;
}

type MinimapPlayer = MinimapModelPlayer;

type RendererMinimapTileCollection = RendererMinimapMap<MinimapTile>['tiles'];

interface MinimapTileCollection extends RendererMinimapTileCollection, MinimapModelTiles<MinimapTile> {
  getByDisplayCoords(x: number, y: number): MinimapTile | undefined;
  /** Required by MapTileIntersectHelper; present on the real tile collection. */
  getByMapCoords(x: number, y: number): MinimapTile | undefined;
}

interface MinimapTileOccupation extends MinimapModelTileOccupation<MinimapTile> {
  calculateTilesForGameObject(tile: MinimapTile, object: MinimapGameObject): MinimapTile[];
  onChange: EventLike<MinimapTileUpdate>;
}

interface MinimapMap extends RendererMinimapMap<MinimapTile> {
  tileOccupation: MinimapTileOccupation;
  tiles: MinimapTileCollection;
}

interface MinimapGameEvents {
  subscribe<TEvent>(type: unknown, handler: (event: TEvent) => void): () => void;
}

interface MinimapGame {
  alliances: MinimapModelAlliances;
  events: MinimapGameEvents;
  map: MinimapMap;
  mapShroudTrait: { getPlayerShroud(player: MinimapPlayer): MinimapShroud | undefined };
  rules: { general: { paradrop: MinimapModelParadropRules } };
  speed: { value: number };
}

interface MinimapWorldScene {
  cameraPan: { getPan(): Point2 };
  cameraZoom?: { getZoom(): number };
  viewport: Viewport;
}

interface MinimapPointerEvent {
  button: number;
  intersection: { uv: Point2 };
  isTouch: boolean;
  stopPropagation(): void;
}

interface MinimapPointerEvents {
  addEventListener(
    target: ThreeObject3DLike,
    eventName: string,
    handler: (event: MinimapPointerEvent) => void,
  ): () => void;
}

/** Compatible with SpriteUtils.createRectGeometry return (dispose + translate + buffer attrs). */
type MinimapGeometry = ThreeBufferGeometryLike;

interface MinimapTexture {
  dispose(): void;
  flipY: boolean;
  magFilter: unknown;
  minFilter: unknown;
  needsUpdate: boolean;
}

interface MinimapMesh extends ThreeObject3DLike {
  frustumCulled: boolean;
  geometry: MinimapGeometry;
  material: { dispose(): void };
  matrixAutoUpdate: boolean;
}

interface MinimapOutline {
  geometry: { dispose(): void; vertices: Array<{ set(x: number, y: number, z: number): void }>; verticesNeedUpdate: boolean };
  material: { dispose(): void };
  matrixAutoUpdate: boolean;
  position: { x: number; y: number };
  updateMatrix(): void;
}

interface MinimapRendererLike {
  canvasToDxy(x: number, y: number): Point2;
  dxyToCanvas(x: number, y: number): Point2;
  renderFull(): HTMLCanvasElement;
  renderIncremental(tiles: Iterable<MinimapTile>): void;
}

interface MinimapModelLike extends MinimapColorModel<MinimapTile> {
  computeAllColors(): void;
  updateColors(tiles: Iterable<MinimapTile>): void;
}

type MinimapPing = InstanceType<typeof MinimapPingClass>;

interface MinimapPingEntry {
  duration: number;
  obj: MinimapPing;
  startTime: number | undefined;
}

interface MinimapRadarEvent {
  radarEventType: d.RadarEventType;
  target: MinimapPlayer;
  tile: MinimapTile;
}

interface MinimapRadarRules extends d.RadarEventAnimationRules {
  getEventMarkerColors(eventType: d.RadarEventType): { high: number; low: number } | undefined;
  getEventVisibilityDuration(eventType: d.RadarEventType): number;
}

interface MinimapThreeRuntime {
  Line: new (geometry: ThreeLegacyGeometryLike, material: ThreeLineBasicMaterialLike) => MinimapOutline;
  Mesh: new (geometry: { dispose(): void }, material: { dispose(): void }) => MinimapMesh;
  MeshBasicMaterial: new (parameters: { map: MinimapTexture; side: unknown }) => { dispose(): void };
  Texture: new (canvas: HTMLCanvasElement) => MinimapTexture;
  NearestFilter: unknown;
  DoubleSide: unknown;
}

const ThreeRuntime = THREE as never as MinimapThreeRuntime;

let __export_Minimap: typeof f;
class f extends i.UiObject {
    private declare blocksWorldInput: boolean;
    declare _onClick: c.EventDispatcher<MinimapTile, f>;
    declare _onMouseMove: c.EventDispatcher<MinimapTile | undefined, f>;
    declare _onMouseOut: c.EventDispatcher<void, f>;
    declare _onMouseOver: c.EventDispatcher<void, f>;
    declare _onRightClick: c.EventDispatcher<MinimapTile, f>;
    declare borderColor: string;
    declare disposables: InstanceType<typeof s.CompositeDisposable>;
    declare fitSize: Size | undefined;
    declare game: MinimapGame;
    declare handleObjectChange: (event: { target: MinimapGameObject }) => void;
    declare handleRadarEvent: (event: MinimapRadarEvent) => void;
    declare handleShroudUpdate: (event: MinimapShroudUpdate, shroud: MinimapShroud) => void;
    declare handleTileUpdate: (event: MinimapTileUpdate) => void;
    declare lastCanvasUpdate: number | undefined;
    declare lastPan: Point2 | undefined;
    declare lastViewport: Viewport | undefined;
    declare lastZoom: number | undefined;
    declare localPlayer: MinimapPlayer | undefined;
    declare mapTileIntersectHelper: {
      getTileAtScreenPoint(point: Point2): Pick<MinimapTile, 'rx' | 'ry'> & Partial<MinimapTile> | undefined;
    } | undefined;
    declare mesh: MinimapMesh | undefined;
    declare minimapModel: MinimapModelLike;
    declare minimapRenderer: MinimapRendererLike;
    declare needsFullRedraw: boolean;
    declare pings: MinimapPingEntry[];
    declare queuedHoverUv: Point2 | undefined;
    declare radarRules: MinimapRadarRules;
    declare shroud: MinimapShroud | undefined;
    declare size: Size;
    declare texture: MinimapTexture | undefined;
    declare tilesForRecalc: Set<MinimapTile>;
    declare tilesForRedraw: Set<MinimapTile>;
    declare viewportOutline: MinimapOutline | undefined;
    declare worldScene: MinimapWorldScene | undefined;
    declare wrapperObj: ThreeObject3DLike | undefined;

    get onClick(): EventLike<MinimapTile, f> {
      return this._onClick.asEvent();
    }
    get onRightClick(): EventLike<MinimapTile, f> {
      return this._onRightClick.asEvent();
    }
    get onMouseOver(): EventLike<void, f> {
      return this._onMouseOver.asEvent();
    }
    get onMouseMove(): EventLike<MinimapTile | undefined, f> {
      return this._onMouseMove.asEvent();
    }
    get onMouseOut(): EventLike<void, f> {
      return this._onMouseOut.asEvent();
    }
    constructor(e: MinimapGame, t: MinimapPlayer | undefined, i: string, r: MinimapRadarRules) {
      (super(new THREE.Object3D()),
        (this.blocksWorldInput = false),
        (this.game = e),
        (this.localPlayer = t),
        (this.borderColor = i),
        (this.radarRules = r),
        (this.disposables = new s.CompositeDisposable()),
        (this.tilesForRecalc = new Set()),
        (this.tilesForRedraw = new Set()),
        (this.needsFullRedraw = !1),
        (this.pings = []),
        (this._onClick = new c.EventDispatcher()),
        (this._onRightClick = new c.EventDispatcher()),
        (this._onMouseOver = new c.EventDispatcher()),
        (this._onMouseMove = new c.EventDispatcher()),
        (this._onMouseOut = new c.EventDispatcher()),
        (this.handleTileUpdate = ({ tiles: e }: MinimapTileUpdate) => {
          e.forEach((e) => {
            (this.tilesForRecalc.add(e), this.tilesForRedraw.add(e));
          });
        }),
        (this.handleShroudUpdate = (e: MinimapShroudUpdate, i: MinimapShroud) => {
          'incremental' === e.type
            ? e.coords.forEach((e) => {
                var t;
                for (t of i.findTilesAtShroudCoords(e, this.map.tiles)) this.tilesForRedraw.add(t);
              })
            : (this.needsFullRedraw = !0);
        }),
        (this.handleObjectChange = (e: { target: MinimapGameObject }) => {
          e.target.isSpawned &&
            this.map.tileOccupation.calculateTilesForGameObject(e.target.tile, e.target).forEach((e) => {
              (this.tilesForRecalc.add(e), this.tilesForRedraw.add(e));
            });
        }),
        (this.handleRadarEvent = (t: MinimapRadarEvent) => {
          if (t.target !== this.localPlayer) return;
          const colors = this.radarRules.getEventMarkerColors(t.radarEventType);
          if (!colors) return;
          const duration = this.radarRules.getEventVisibilityDuration(t.radarEventType);
          if (duration <= 0) return;
          const center = this.minimapRenderer.dxyToCanvas(t.tile.dx, t.tile.dy);
          const ping = new MinimapPingClass(this.radarRules, colors.high, colors.low);
          ping.setPosition(this.wrapperObj!.position.x + center.x, this.wrapperObj!.position.y + center.y);
          this.pings.push({ obj: ping, startTime: undefined, duration });
        }),
        (this.shroud = this.localPlayer && e.mapShroudTrait.getPlayerShroud(this.localPlayer)),
        (this.minimapModel = new MinimapModel(
          e.map.tiles,
          e.map.tileOccupation,
          this.shroud,
          this.localPlayer,
          this.game.alliances,
          this.game.rules.general.paradrop,
        )));
    }
    get map(): MinimapMap {
      return this.game.map;
    }
    setFitSize(e: Size): void {
      var t = this.fitSize;
      ((this.fitSize = e).width === t?.width && e.height === t?.height) || this.forceRerender();
    }
    forceRerender(): void {
      var e, t, i, r;
      this.wrapperObj &&
        this.fitSize &&
        (this.get3DObject()!.remove(this.wrapperObj),
        this.destroyMesh(),
        ({ mesh: e, texture: t, wrapperObj: i, canvasLayoutSize: r } = this.renderMinimap(this.fitSize)),
        (this.mesh = e),
        (this.texture = t),
        (this.wrapperObj = i),
        (this.size = r),
        this.get3DObject()!.add(i),
        this.setupListeners(this.mesh),
        (this.lastViewport = void 0));
    }
    initWorld(e: MinimapWorldScene): void {
      ((this.worldScene = e),
        (this.mapTileIntersectHelper = new MapTileIntersectHelper(this.map, e)));
    }
    changeLocalPlayer(e: MinimapPlayer | undefined): void {
      ((this.localPlayer = e),
        this.shroud?.onChange.unsubscribe(this.handleShroudUpdate),
        (this.shroud = this.localPlayer && this.game.mapShroudTrait.getPlayerShroud(this.localPlayer)),
        this.shroud?.onChange.subscribe(this.handleShroudUpdate),
        (this.minimapModel = new MinimapModel(
          this.game.map.tiles,
          this.game.map.tileOccupation,
          this.shroud,
          this.localPlayer,
          this.game.alliances,
          this.game.rules.general.paradrop,
        )),
        this.forceRerender());
    }
    create3DObject(): void {
      if ((super.create3DObject(), !this.mesh)) {
        const fitSize = this.fitSize;
        if (!fitSize) throw new Error('setFitSize must be called before first render');
        const rendered = this.renderMinimap(fitSize);
        ((this.mesh = rendered.mesh),
          (this.texture = rendered.texture),
          (this.wrapperObj = rendered.wrapperObj),
          (this.size = rendered.canvasLayoutSize),
          this.get3DObject()!.add(rendered.wrapperObj),
          this.setupListeners(this.mesh),
          this.map.tileOccupation.onChange.subscribe(this.handleTileUpdate),
          this.disposables.add(() => this.map.tileOccupation.onChange.unsubscribe(this.handleTileUpdate)),
          this.shroud?.onChange.subscribe(this.handleShroudUpdate),
          this.disposables.add(
            this.game.events.subscribe(h.EventType.ObjectOwnerChange, this.handleObjectChange),
            this.game.events.subscribe(h.EventType.ObjectDisguiseChange, this.handleObjectChange),
            this.game.events.subscribe<{ target: MinimapGameObject }>(h.EventType.ObjectDestroy, (e) => {
              var t;
              !e.target.isBuilding() ||
                ((t = e.target).rules.leaveRubble &&
                  this.map.tileOccupation.calculateTilesForGameObject(t.tile, t).forEach((e) => {
                    (this.tilesForRecalc.add(e), this.tilesForRedraw.add(e));
                  }));
            }),
            this.game.events.subscribe(h.EventType.RadarEvent, this.handleRadarEvent),
          ));
      }
    }
    renderMinimap(e: Size): { canvasLayoutSize: Size; mesh: MinimapMesh; texture: MinimapTexture; wrapperObj: ThreeObject3DLike } {
      ((this.minimapRenderer = new MinimapRenderer(this.map, this.minimapModel, e, this.borderColor, 2)),
        this.minimapModel.computeAllColors());
      const canvas = this.minimapRenderer.renderFull();
      const canvasLayoutSize = {
          width: 0.5 * canvas.width,
          height: 0.5 * canvas.height,
      };
      const position = this.computeMinimapPosition(e, canvasLayoutSize);
      const texture = this.createTexture(canvas);
      const mesh = this.createMesh(texture, canvasLayoutSize.width, canvasLayoutSize.height);
      let a = new THREE.Object3D();
      return (
        (a.matrixAutoUpdate = !1),
        (a.position.x = position.x),
        (a.position.y = position.y),
        a.updateMatrix(),
        a.add(mesh),
        {
          mesh,
          texture,
          wrapperObj: a,
          canvasLayoutSize,
        }
      );
    }
    computeMinimapPosition(e: Size, t: Size): Point2 {
      return {
        x: Math.floor((e.width - t.width) / 2),
        y: Math.floor((e.height - t.height) / 2),
      };
    }
    createTexture(e: HTMLCanvasElement): MinimapTexture {
      let t = new ThreeRuntime.Texture(e);
      return (
        (t.needsUpdate = !0),
        (t.flipY = !1),
        (t.minFilter = ThreeRuntime.NearestFilter),
        (t.magFilter = ThreeRuntime.NearestFilter),
        t
      );
    }
    createMesh(e: MinimapTexture, t: number, i: number): MinimapMesh {
      let r = n.SpriteUtils.createRectGeometry(t, i);
      (n.SpriteUtils.addRectUvs(
        r,
        {
          x: 0,
          y: 0,
          width: t,
          height: i,
        },
        {
          width: t,
          height: i,
        },
      ),
        r.translate(t / 2, i / 2, 0));
      var s = new ThreeRuntime.MeshBasicMaterial({
        map: e,
        side: ThreeRuntime.DoubleSide,
      });
      let a = new ThreeRuntime.Mesh(r, s);
      return ((a.matrixAutoUpdate = !1), (a.frustumCulled = !1), a);
    }
    setBlocksWorldInput(blocks: boolean): void {
      this.blocksWorldInput = blocks;
    }
    setupListeners(e: MinimapMesh): void {
      const pointerEvents = this.getPointerEvents() as MinimapPointerEvents | undefined;
      if (!pointerEvents) throw new Error('Must call setPointerEvents before rendering');
      this.disposables.add(
        pointerEvents.addEventListener(e, 'mousedown', (event) => {
          if (this.blocksWorldInput) event.stopPropagation();
        }),
        pointerEvents.addEventListener(e, 'mouseup', (event) => {
          if (this.blocksWorldInput) event.stopPropagation();
        }),
        pointerEvents.addEventListener(e, 'click', (e) => {
          if (this.blocksWorldInput) e.stopPropagation();
          var t = this.computeIntersectionTile(e.intersection.uv);
          t &&
            (2 === e.button || e.isTouch
              ? this._onRightClick.dispatch(this, t)
              : 0 === e.button && this._onClick.dispatch(this, t));
        }),
        pointerEvents.addEventListener(e, 'mouseover', () => this._onMouseOver.dispatch(this)),
        pointerEvents.addEventListener(e, 'mousemove', (e) => (this.queuedHoverUv = e.intersection.uv)),
        pointerEvents.addEventListener(e, 'mouseout', () => {
          this.queuedHoverUv = undefined;
          this._onMouseOut.dispatch(this);
        }),
      );
    }
    computeIntersectionTile(e: Point2): MinimapTile | undefined {
      return this.canvasCoordsToTile(e.x * this.size.width, e.y * this.size.height);
    }
    canvasCoordsToTile(e: number, t: number): MinimapTile | undefined {
      let i = this.minimapRenderer.canvasToDxy(e, t);
      return (
        (i.x = Math.round(i.x)),
        (i.y = Math.round(i.y)),
        this.map.tiles.getByDisplayCoords(i.x, i.y + ((i.x % 2) - (i.y % 2)))
      );
    }
    update(t: number): void {
      if ((super.update(t), !this.lastCanvasUpdate || t - this.lastCanvasUpdate >= 1e3 / 30)) {
        if (
          (this.tilesForRecalc.size &&
            (this.minimapModel.updateColors(this.tilesForRecalc), this.tilesForRecalc.clear()),
          this.needsFullRedraw &&
            (this.minimapRenderer.renderFull(),
            (this.texture!.needsUpdate = !0),
            (this.needsFullRedraw = !1),
            this.tilesForRedraw.clear()),
          this.tilesForRedraw.size &&
            ((this.lastCanvasUpdate = t),
            this.minimapRenderer.renderIncremental(this.tilesForRedraw),
            (this.texture!.needsUpdate = !0),
            this.tilesForRedraw.clear()),
          this.worldScene)
        ) {
          const pan = this.worldScene.cameraPan.getPan();
          const viewport = this.worldScene.viewport;
          const zoom = this.worldScene.cameraZoom?.getZoom() ?? 1;
          const viewportChanged = !this.lastViewport || !a.rectEquals(viewport, this.lastViewport);
          const zoomChanged = this.lastZoom !== zoom;
          if (!a.pointEquals(pan, this.lastPan) || viewportChanged || zoomChanged) {
            ((this.lastPan = pan), (this.lastViewport = viewport), (this.lastZoom = zoom));
            const centerTile = this.mapTileIntersectHelper!.getTileAtScreenPoint({
              x: viewport.x + viewport.width / 2,
              y: viewport.y + viewport.height / 2,
            });
            if (!centerTile) return void console.warn('Current pan intersects no map tile');
            const screenTileSize = l.IsoCoords.screenToScreenTile(viewport.width / (2 * zoom), viewport.height / (2 * zoom));
            const viewportTileRect = {
              x: centerTile.dx - screenTileSize.x,
              y: centerTile.dy - screenTileSize.y,
              width: 2 * screenTileSize.x,
              height: 2 * screenTileSize.y,
            };
            if (!this.viewportOutline || viewportChanged || zoomChanged) {
              const outlineOrigin = this.minimapRenderer.dxyToCanvas(viewportTileRect.x, viewportTileRect.y);
              const outlineEnd = this.minimapRenderer.dxyToCanvas(
                viewportTileRect.x + viewportTileRect.width,
                viewportTileRect.y + viewportTileRect.height,
              );
              const outlineSize = {
                width: outlineEnd.x - outlineOrigin.x,
                height: outlineEnd.y - outlineOrigin.y,
              };
              this.viewportOutline
                ? this.updateOutlineSize(this.viewportOutline, outlineSize.width, outlineSize.height)
                : ((this.viewportOutline = this.createViewportOutline(outlineSize.width, outlineSize.height)),
                  (this.viewportOutline.matrixAutoUpdate = !1),
                  this.wrapperObj!.add(this.viewportOutline));
            }
            const outlinePosition = this.minimapRenderer.dxyToCanvas(viewportTileRect.x, viewportTileRect.y);
            ((this.viewportOutline!.position.x = Math.max(2, Math.floor(outlinePosition.x))),
              (this.viewportOutline!.position.y = Math.max(1, Math.floor(outlinePosition.y))),
              this.viewportOutline!.updateMatrix());
          }
        }
        (this.queuedHoverUv &&
          (() => {
            const hoverTile = this.computeIntersectionTile(this.queuedHoverUv!);
            this.queuedHoverUv = void 0;
            this._onMouseMove.dispatch(this, hoverTile);
          })(),
          this.pings.forEach((e) => {
            e.startTime
              ? t - e.startTime > e.duration / ((p.GameSpeed.BASE_TICKS_PER_SECOND / 1e3) * this.game.speed.value) &&
                (this.remove(e.obj), e.obj.destroy(), this.pings.splice(this.pings.indexOf(e), 1))
              : ((e.startTime = t), this.add(e.obj));
          }));
      }
    }
    createViewportOutline(e: number, t: number): MinimapOutline {
      let i = new THREE.Geometry();
      i.vertices.push(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, t, 0),
        new THREE.Vector3(e, t, 0),
        new THREE.Vector3(e, 0, 0),
        new THREE.Vector3(0, 0, 0),
      );
      var r = new THREE.LineBasicMaterial({
        color: this.borderColor,
        transparent: !0,
        side: THREE.DoubleSide,
      });
      return new ThreeRuntime.Line(i, r);
    }
    updateOutlineSize(e: MinimapOutline, t: number, i: number): void {
      let r = e.geometry;
      (r.vertices[1].set(0, i, 0), r.vertices[2].set(t, i, 0), r.vertices[3].set(t, 0, 0), (r.verticesNeedUpdate = !0));
    }
    destroy(): void {
      (super.destroy(),
        this.destroyMesh(),
        this.shroud?.onChange.unsubscribe(this.handleShroudUpdate),
        this.disposables.dispose());
    }
    destroyMesh(): void {
      (this.mesh && (this.mesh.geometry.dispose(), this.mesh.material.dispose()),
        this.texture?.dispose(),
        this.destroyViewportOutline());
    }
    destroyViewportOutline(): void {
      this.viewportOutline &&
        (this.wrapperObj?.remove(this.viewportOutline),
        this.viewportOutline.geometry.dispose(),
        this.viewportOutline.material.dispose(),
        (this.viewportOutline = void 0));
    }
  }
__export_Minimap = f;
export { __export_Minimap as Minimap };
