import * as __dep0 from '../engine/gfx/Renderer';
import * as __dep1 from '../engine/Engine';
import * as __dep2 from '../engine/IsoCoords';
import * as __dep3 from '../game/Player';
import * as __dep4 from '../engine/renderable/WorldScene';
import * as __dep5 from '../game/rules/Rules';
import * as __dep6 from '../engine/renderable/entity/map/MapGrid';
import * as __dep7 from '../util/BoxedVar';
import * as __dep8 from '../engine/UiAnimationLoop';
import * as __dep9 from '../engine/ImageFinder';
import * as __dep10 from '../game/art/Art';
import * as __dep11 from '../engine/renderable/entity/RenderableFactory';
import * as __dep12 from '../engine/TheaterType';
import * as __dep13 from '../game/theater/rampHeights';
import * as __dep14 from '../game/Alliances';
import * as __dep15 from '../game/PlayerList';
import * as __dep16 from '../game/gameobject/selection/SelectionLevel';
import * as __dep17 from '../game/gameobject/unit/VeteranLevel';
import * as __dep18 from '../game/gameobject/ObjectFactory';
import * as __dep19 from '../engine/type/ObjectType';
import * as __dep20 from '../gui/PointerEvents';
import * as __dep21 from '../util/disposable/CompositeDisposable';
import * as __dep22 from '../game/gameobject/selection/UnitSelection';
import * as __dep23 from './CameraZoomControls';
import * as __dep24 from '../engine/Lighting';
import * as __dep25 from '../game/map/TileCollection';
import * as __dep26 from '../game/gameobject/trait/MoveTrait';
import * as __dep27 from '../game/map/TileOccupation';
import * as __dep28 from '../game/map/Bridges';
import * as __dep29 from '../data/Strings';
import * as __dep30 from '../game/map/MapBounds';
import * as __dep31 from '../engine/renderable/entity/unit/FlyerHelperMode';
import * as __dep32 from '../engine/gfx/lighting/LightingDirector';
import * as __dep33 from '../game/World';
import * as __dep34 from '../engine/RenderableManager';
import * as __dep35 from '../engine/renderable/builder/VxlBuilderFactory';
import * as __dep36 from '../engine/renderable/builder/vxlGeometry/VxlGeometryPool';
import * as __dep37 from '../engine/gfx/geometry/VxlGeometryCache';
import * as __dep38 from '../engine/renderable/entity/unit/ShadowQuality';
import * as __dep39 from '../gui/CanvasMetrics';
import * as __dep40 from '../game/gameobject/unit/ZoneType';
import * as __dep41 from '../util/math';
import * as __dep42 from '../game/gameobject/trait/interface/NotifyTileChange';
import * as __dep43 from '../engine/type/TiberiumType';
import {
  constructEntityTesterRuntime as construct,
  type EntityTesterRenderer,
  type EntityTesterRules,
  type EntityTesterSelectableRenderable,
  type EntityTesterWorldScene,
  asEntityTesterWorldSceneFactory,
} from './EntityTesterTypes';

const o = __dep0, u = __dep1, l = __dep2, d = __dep3, c = __dep4, h = __dep5, r = __dep6, g = __dep7;
const p = __dep8, m = __dep9, f = __dep10, y = __dep11, T = __dep12, v = __dep13, b = __dep14, S = __dep15;
const w = __dep16, E = __dep17, C = __dep18, x = __dep19, O = __dep20, i = __dep21, A = __dep22, M = __dep23;
const R = __dep24, P = __dep25, I = __dep26, k = __dep27, B = __dep28, N = __dep29, j = __dep30, L = __dep31;
const D = __dep32, F = __dep33, _ = __dep34, U = __dep35, H = __dep36, G = __dep37, V = __dep38, W = __dep39;
const z = __dep40, K = __dep41, q = __dep42, $ = __dep43;

interface DebugVehicle {
  airSpawnTrait?: { availableSpawns: unknown; debugSetStorage(target: unknown, amount: number): void };
  applyRocking(direction: number, amount: number): void;
  direction: number;
  dispose(): void;
  harvesterTrait?: { addBails(type: unknown, amount: number): void };
  isDestroyed: boolean;
  isDisposed: boolean;
  isFiring: boolean;
  moveTrait: { moveState: number };
  owner: { color: { asHex(): number } };
  position: { tile: DebugTile };
  rocking?: unknown;
  rules: { consideredAircraft: boolean; naval: boolean; turret: unknown; turretCount: number };
  tilterTrait?: { [key: PropertyKey]: ((vehicle: DebugVehicle) => void) | undefined };
  transportTrait?: { units: DebugVehicle[] };
  turretNo: number;
  turretTrait?: { facing: number };
  veteranTrait?: { veteranLevel: number };
  warpedOutTrait: { debugSetActive(value: boolean): void };
  zone: number;
}
interface DebugTile { rampType: number; rx: number; ry: number; z: number; }
interface DebugRules extends EntityTesterRules { vehicleRules: Map<string, unknown>; }
interface DebugObjectFactory { create(type: unknown, name: string, rules: DebugRules, art: unknown): DebugVehicle; }
interface DebugRenderableManager { getRenderableByGameObject(object: DebugVehicle): EntityTesterSelectableRenderable | undefined; init(): void; }

export class VehicleTester {
    static controlsEl: HTMLDivElement | undefined;
    static currentVehicle: DebugVehicle | undefined;
    static currentRenderable: EntityTesterSelectableRenderable | undefined;
    static fixedDirection: number | undefined;
    static renderer: EntityTesterRenderer;
    static rules: DebugRules;
    static art: { hasObject(name: string, type: unknown): boolean };
    static images: unknown;
    static voxels: unknown;
    static voxelAnims: unknown;
    static theater: { tileSets: unknown };
    static uiAnimationLoop: { destroy(): void; start(): void };
    static world: { removeObject(object: DebugVehicle): void; spawnObject(object: DebugVehicle): void };
    static worldScene: EntityTesterWorldScene;
    static vxlGeometryPool: unknown;
    static listEl: HTMLDivElement;
    static timeoutId: ReturnType<typeof setTimeout> | undefined;
    static tile: DebugTile = { rx: 1, ry: 1, rampType: 0, z: 0 };
    static disposables: { add(...entries: unknown[]): unknown; dispose(): void } = new i.CompositeDisposable();

    static async main(e: unknown): Promise<void> {
      let t = (this.renderer = construct<EntityTesterRenderer>(o.Renderer, [800, 600]));
      (t.init(document.body), t.initStats(document.body));
      let i = asEntityTesterWorldSceneFactory(c.WorldScene.factory)(
        {
          x: 0,
          y: 0,
          width: 800,
          height: 600,
        },
        new g.BoxedVar(!0),
        new g.BoxedVar(V.ShadowQuality.High),
      );
      (this.disposables.add(i),
        (i.scene.background = new THREE.Color(12632256)),
        l.IsoCoords.init({
          x: 0,
          y: 0,
        }),
        (this.theater = await u.Engine.loadTheater(T.TheaterType.Temperate)));
      var r = construct<DebugRules>(h.Rules, [u.Engine.getRules()]);
      ((this.rules = r),
        (this.art = construct<{ hasObject(name: string, type: unknown): boolean }>(f.Art, [r, u.Engine.getArt()])),
        (this.images = u.Engine.getImages()),
        (this.voxels = u.Engine.getVoxels()),
        (this.voxelAnims = u.Engine.getVoxelAnims()),
        this.buildBrowser(r.vehicleRules));
      let s = new W.CanvasMetrics(t.getCanvas(), window, t);
      (s.init(), this.disposables.add(s));
      const pointerEvents = construct<unknown>(O.PointerEvents, [
        t,
        {
          x: 0,
          y: 0,
        },
        document,
        s,
      ]);
      const cameraZoomControls = construct<{ init(): void }>(M.CameraZoomControls, [pointerEvents, i.cameraZoom]);
      (this.disposables.add(cameraZoomControls, pointerEvents), cameraZoomControls.init(), t.addScene(i));
      let n = (this.uiAnimationLoop = construct<{ destroy(): void; start(): void }>(p.UiAnimationLoop, [t]));
      (n.start(),
        (this.worldScene = i),
        (this.vxlGeometryPool = construct<unknown>(H.VxlGeometryPool, [construct<unknown>(G.VxlGeometryCache, [])])),
        this.addGrid(),
        this.createFloor());
    }
    static addGrid(): void {
      let e = construct<{ get3DObject(): unknown }>(r.MapGrid, [{
        width: 10,
        height: 10,
      }]);
      var t = e.get3DObject();
      let i = new THREE.Object3D();
      (i.add(t), this.worldScene.scene.add(i));
    }
    static createFloor(): void {
      var e = new THREE.PlaneGeometry(1e4, 1e4);
      let t = new THREE.ShadowMaterial();
      t.opacity = 0.5;
      let i = new THREE.Mesh(e, t);
      ((i.rotation.x = -Math.PI / 2),
        (i.receiveShadow = !0),
        (i.renderOrder = 2e5),
        (i.position.y = 1),
        this.worldScene.scene.add(i));
    }
    static selectVehicle(e: string): void {
      this.currentVehicle &&
        !this.currentVehicle.isDisposed &&
        (this.world.removeObject(this.currentVehicle), this.currentVehicle.dispose());
      const t = construct<{ color: { asHex(): number } }>(d.Player, ['Player']);
      (this.disposables.add(t), (t.color = this.rules.getMultiplayerColors().get('DarkRed')!));
      const alliances = construct<unknown>(b.Alliances, [construct<unknown>(S.PlayerList, [])]);
      const unitSelection = construct<unknown>(A.UnitSelection, []);
      const lighting = construct<unknown>(R.Lighting, []);
      this.disposables.add(lighting);
      const renderableFactory = construct<unknown>(y.RenderableFactory, [
          construct<unknown>(g.BoxedVar, [t]),
          unitSelection,
          alliances,
          this.rules,
          this.art,
          void 0,
          construct<unknown>(m.ImageFinder, [this.images, this.theater]),
          u.Engine.getPalettes(),
          this.voxels,
          this.voxelAnims,
          this.theater,
          this.worldScene.camera,
          lighting,
          construct<unknown>(D.LightingDirector, [lighting, this.renderer, construct<unknown>(g.BoxedVar, [1])]),
          construct<unknown>(g.BoxedVar, [!1]),
          construct<unknown>(g.BoxedVar, [!1]),
          construct<unknown>(g.BoxedVar, [2]),
          void 0,
          construct<unknown>(N.Strings, []),
          construct<unknown>(g.BoxedVar, [L.FlyerHelperMode.Selected]),
          construct<unknown>(g.BoxedVar, [!1]),
          construct<unknown>(U.VxlBuilderFactory, [this.vxlGeometryPool, !1, this.worldScene.camera]),
          new Map(),
        ]);
      const tiles = construct<unknown>(P.TileCollection, [[], null, this.rules.general, K.getRandomInt]);
      const tileOccupation = construct<unknown>(k.TileOccupation, [tiles]);
      const mapBounds = construct<unknown>(j.MapBounds, []);
      const bridges = construct<unknown>(B.Bridges, [this.theater.tileSets, tiles, tileOccupation, mapBounds, this.rules]);
      const objectFactory = construct<DebugObjectFactory>(C.ObjectFactory, [tiles, tileOccupation, bridges, construct<unknown>(g.BoxedVar, [1])]);
      const o = (this.currentVehicle = objectFactory.create(x.ObjectType.Vehicle, e, this.rules, this.art));
      ((o.owner = t),
        (o.position.tile = this.tile),
        o.harvesterTrait
          ? (o.harvesterTrait.addBails($.TiberiumType.Ore, 5), o.harvesterTrait.addBails($.TiberiumType.Gems, 10))
          : o.transportTrait &&
            o.transportTrait.units.push(
              objectFactory.create(x.ObjectType.Vehicle, 'FV', this.rules, this.art),
              objectFactory.create(x.ObjectType.Infantry, 'E1', this.rules, this.art),
              objectFactory.create(x.ObjectType.Infantry, 'CLEG', this.rules, this.art),
            ),
        o.tilterTrait?.[q.NotifyTileChange.onTileChange]!(o));
      const l = (this.world = construct<{ removeObject(object: DebugVehicle): void; spawnObject(object: DebugVehicle): void }>(F.World, []));
      const renderableManager = construct<DebugRenderableManager>(_.RenderableManager, [l, this.worldScene, this.worldScene.camera, renderableFactory]);
      (renderableManager.init(), this.disposables.add(renderableManager), l.spawnObject(o));
      const h = (this.currentRenderable = renderableManager.getRenderableByGameObject(o)!);
      (h.selectionModel.setSelectionLevel(w.SelectionLevel.Selected),
        h.selectionModel.setControlGroupNumber(3),
        this.buildControls());
    }
    static buildControls(): void {
      this.controlsEl && document.body.removeChild(this.controlsEl);
      let t = (this.controlsEl = document.createElement('div'));
      ((t.style.position = 'absolute'),
        (t.style.left = '0'),
        (t.style.top = '0'),
        (t.style.width = '200px'),
        (t.style.padding = '5px'),
        (t.style.background = 'rgba(255, 255, 255, 0.5)'),
        (t.style.border = '1px black solid'),
        t.appendChild(document.createTextNode('Remap color:')));
      let e = this.rules.getMultiplayerColors(),
        r = document.createElement('select');
      ((r.style.display = 'block'),
        r.addEventListener('change', () => {
          this.currentVehicle!.owner.color = e.get(r.value)!;
        }),
        t.appendChild(r),
        e.forEach((e, t) => {
          let i = document.createElement('option');
          ((i.innerHTML = t),
            (i.value = t),
            (i.selected = e.asHex() === this.currentVehicle!.owner.color.asHex()),
            r.appendChild(i));
        }),
        t.appendChild(document.createTextNode('Selection level:')));
      let i = document.createElement('div');
      (t.appendChild(i),
        [w.SelectionLevel.None, w.SelectionLevel.Hover, w.SelectionLevel.Selected].forEach((e) => {
          let t = document.createElement('button');
          ((t.innerHTML = w.SelectionLevel[e]),
            t.addEventListener('click', () => this.currentRenderable!.selectionModel.setSelectionLevel(e)),
            i.appendChild(t));
        }),
        t.appendChild(document.createTextNode('Veteran level:')));
      let s = document.createElement('div');
      (t.appendChild(s),
        this.currentVehicle!.veteranTrait &&
          [E.VeteranLevel.None, E.VeteranLevel.Veteran, E.VeteranLevel.Elite].forEach((e) => {
            let t = document.createElement('button');
            ((t.innerHTML = E.VeteranLevel[e]),
              t.addEventListener('click', () => (this.currentVehicle!.veteranTrait!.veteranLevel = e)),
              s.appendChild(t));
          }),
        t.appendChild(document.createTextNode('Ramp type:')));
      let a = document.createElement('select');
      ((a.style.display = 'block'),
        a.addEventListener('change', () => {
          ((this.tile.rampType = Number(a.value)),
            this.currentVehicle!.tilterTrait?.[q.NotifyTileChange.onTileChange]!(this.currentVehicle!));
        }),
        t.appendChild(a));
      for (let y = 0; y < v.rampHeights.length; ++y) {
        let e = document.createElement('option');
        ((e.innerHTML = '' + y), (e.value = '' + y), a.appendChild(e));
      }
      t.appendChild(document.createTextNode('Turret #:'));
      let n = document.createElement('select');
      ((n.style.display = 'block'),
        (n.disabled = !this.currentVehicle!.rules.turret),
        n.addEventListener('change', () => {
          this.currentVehicle!.turretNo = Number(n.value);
        }),
        t.appendChild(n));
      for (let T = 0; T < this.currentVehicle!.rules.turretCount; ++T) {
        let e = document.createElement('option');
        ((e.innerHTML = '' + T), (e.value = '' + T), n.appendChild(e));
      }
      t.appendChild(document.createTextNode('isMoving:'));
      let o = document.createElement('input');
      ((o.type = 'checkbox'),
        (o.style.display = 'block'),
        o.addEventListener('change', (e) => {
          var t = (e.target as HTMLInputElement).checked;
          ((this.currentVehicle!.moveTrait.moveState = t ? I.MoveState.Moving : I.MoveState.Idle),
            this.currentVehicle!.rules.consideredAircraft && t
              ? (this.currentVehicle!.zone = z.ZoneType.Air)
              : (this.currentVehicle!.zone = this.currentVehicle!.rules.naval ? z.ZoneType.Water : z.ZoneType.Ground));
        }),
        t.appendChild(o),
        t.appendChild(document.createTextNode('isFiring:')));
      let l = document.createElement('input');
      ((l.type = 'checkbox'),
        (l.style.display = 'block'),
        l.addEventListener('change', (e) => {
          this.currentVehicle!.isFiring = (e.target as HTMLInputElement).checked;
        }),
        t.appendChild(l),
        t.appendChild(document.createTextNode('isRocking:')));
      let c = document.createElement('input');
      if (
        ((c.type = 'checkbox'),
        (c.style.display = 'block'),
        c.addEventListener('change', (e) => {
          (e.target as HTMLInputElement).checked
            ? this.currentVehicle!.applyRocking(360 * Math.random(), 1)
            : (this.currentVehicle!.rocking = void 0);
        }),
        t.appendChild(c),
        this.currentVehicle!.airSpawnTrait)
      ) {
        t.appendChild(document.createTextNode('hasSpawns:'));
        let e = document.createElement('input');
        ((e.type = 'checkbox'),
          (e.style.display = 'block'),
          (e.checked = !!this.currentVehicle!.airSpawnTrait!.availableSpawns),
          e.addEventListener('change', (e) => {
            var t = (e.target as HTMLInputElement).checked ? 1 : 0;
            this.currentVehicle!.airSpawnTrait!.debugSetStorage(null, t);
          }),
          t.appendChild(e));
      }
      t.appendChild(document.createTextNode('Warped out:'));
      let h = document.createElement('input');
      ((h.type = 'checkbox'),
        (h.style.display = 'block'),
        h.addEventListener('change', (e) => {
          this.currentVehicle!.warpedOutTrait.debugSetActive((e.target as HTMLInputElement).checked);
        }),
        t.appendChild(h),
        t.appendChild(document.createTextNode('Direction:')));
      let u = document.createElement('div');
      t.appendChild(u);
      let d = document.createElement('input');
      ((d.type = 'range'),
        (d.min = '-180'),
        (d.max = '180'),
        (d.value = '0'),
        (d.disabled = void 0 === this.fixedDirection),
        (d.style.verticalAlign = 'middle'),
        d.addEventListener('input', () => {
          this.fixedDirection = Number(d.value);
        }),
        u.appendChild(d));
      let g = document.createElement('button');
      ((g.innerHTML = 'Reset'),
        (g.disabled = void 0 === this.fixedDirection),
        (g.style.verticalAlign = 'middle'),
        g.addEventListener('click', () => {
          void 0 !== this.fixedDirection && ((this.fixedDirection = 0), (d.value = '0'));
        }),
        u.appendChild(g));
      let p = document.createElement('input');
      ((p.type = 'checkbox'),
        (p.checked = void 0 === this.fixedDirection),
        p.addEventListener('change', (e) => {
          ((this.fixedDirection = (e.target as HTMLInputElement).checked ? void 0 : 0),
            (d.disabled = g.disabled = void 0 === this.fixedDirection),
            (d.value = '0'));
        }),
        t.appendChild(p));
      let m = document.createElement('label');
      ((m.innerHTML = 'Auto rotate'), t.appendChild(m));
      let f = document.createElement('button');
      ((f.style.display = 'block'),
        (f.style.color = 'red'),
        (f.innerHTML = 'DESTROY'),
        f.addEventListener('click', async () => {
          ((this.currentVehicle!.isDestroyed = !0),
            this.world.removeObject(this.currentVehicle!),
            this.currentVehicle!.dispose(),
            document.body.removeChild(this.controlsEl!),
            (this.controlsEl = void 0));
        }),
        t.appendChild(f),
        document.body.appendChild(t));
    }
    static buildBrowser(e: Map<string, unknown>): void {
      let i = (this.listEl = document.createElement('div'));
      ((i.style.position = 'absolute'),
        (i.style.right = '0'),
        (i.style.top = '0'),
        (i.style.height = '600px'),
        (i.style.width = '200px'),
        (i.style.overflowY = 'auto'),
        (i.style.padding = '5px'),
        (i.style.background = 'rgba(255, 255, 255, 0.5)'),
        (i.style.border = '1px black solid'),
        i.appendChild(document.createTextNode('Vehicle types:')));
      let t = [...e.keys()].filter((e) => this.art.hasObject(e, x.ObjectType.Vehicle)).sort();
      (t.forEach((e) => {
        let t = document.createElement('a');
        ((t.style.display = 'block'),
          (t.textContent = e),
          t.setAttribute('href', 'javascript:;'),
          t.addEventListener('click', () => {
            (console.log('Selected vehicle', e), this.selectVehicle(e));
          }),
          i.appendChild(t));
      }),
        document.body.appendChild(i),
        setTimeout(() => {
          (this.selectVehicle(t[0]!), this.animateVehicle());
        }, 50));
    }
    static animateVehicle(): void {
      ((this.currentVehicle!.direction = this.fixedDirection ?? (this.currentVehicle!.direction + 1) % 360),
        this.currentVehicle!.turretTrait &&
          (this.currentVehicle!.turretTrait.facing =
            this.fixedDirection ?? (this.currentVehicle!.turretTrait.facing + 2) % 360),
        setTimeout(() => this.animateVehicle(), 50));
    }
    static destroy() {
      (this.renderer.destroy(),
        this.uiAnimationLoop.destroy(),
        this.listEl.remove(),
        this.controlsEl && (this.controlsEl.remove(), (this.controlsEl = void 0)),
        this.timeoutId && (clearTimeout(this.timeoutId), (this.timeoutId = void 0)),
        this.disposables.dispose());
    }
}
