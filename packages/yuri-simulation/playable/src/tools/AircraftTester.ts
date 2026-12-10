import * as __dep0 from '../engine/gfx/Renderer';
import * as __dep1 from '../engine/Engine';
import * as __dep2 from '../game/Coords';
import * as __dep3 from '../engine/IsoCoords';
import * as __dep4 from '../game/Player';
import * as __dep5 from '../engine/renderable/WorldScene';
import * as __dep6 from '../game/rules/Rules';
import * as __dep7 from '../engine/renderable/entity/map/MapGrid';
import * as __dep8 from '../util/BoxedVar';
import * as __dep9 from '../engine/UiAnimationLoop';
import * as __dep10 from '../engine/ImageFinder';
import * as __dep11 from '../game/art/Art';
import * as __dep12 from '../engine/renderable/entity/RenderableFactory';
import * as __dep13 from '../engine/TheaterType';
import * as __dep14 from '../game/Alliances';
import * as __dep15 from '../game/PlayerList';
import * as __dep16 from '../game/gameobject/selection/SelectionLevel';
import * as __dep17 from '../game/gameobject/unit/VeteranLevel';
import * as __dep18 from '../gui/PointerEvents';
import * as __dep19 from '../util/disposable/CompositeDisposable';
import * as __dep20 from '../game/gameobject/selection/UnitSelection';
import * as __dep21 from './CameraZoomControls';
import * as __dep22 from '../engine/Lighting';
import * as __dep23 from '../game/gameobject/ObjectFactory';
import * as __dep24 from '../game/map/TileCollection';
import * as __dep25 from '../engine/type/ObjectType';
import * as __dep26 from '../game/gameobject/trait/MoveTrait';
import * as __dep27 from '../game/map/TileOccupation';
import * as __dep28 from '../game/map/Bridges';
import * as __dep29 from '../engine/RenderableManager';
import * as __dep30 from '../game/World';
import * as __dep31 from '../data/Strings';
import * as __dep32 from '../game/map/MapBounds';
import * as __dep33 from '../engine/renderable/entity/unit/FlyerHelperMode';
import * as __dep34 from '../engine/gfx/lighting/LightingDirector';
import * as __dep35 from '../engine/renderable/builder/VxlBuilderFactory';
import * as __dep36 from '../engine/renderable/builder/vxlGeometry/VxlGeometryPool';
import * as __dep37 from '../engine/gfx/geometry/VxlGeometryCache';
import * as __dep38 from '../engine/renderable/entity/unit/ShadowQuality';
import * as __dep39 from '../gui/CanvasMetrics';
import * as __dep40 from '../game/gameobject/unit/ZoneType';
import * as __dep41 from '../util/math';
import {
  constructEntityTesterRuntime as construct,
  type EntityTesterRenderer,
  type EntityTesterRules,
  type EntityTesterWorldScene,
  asEntityTesterWorldSceneFactory,
} from './EntityTesterTypes';
const o = __dep0, h = __dep1, d = __dep2, l = __dep3, u = __dep4, c = __dep5, g = __dep6, r = __dep7;
const p = __dep8, m = __dep9, f = __dep10, y = __dep11, T = __dep12, v = __dep13, b = __dep14, S = __dep15;
const w = __dep16, E = __dep17, C = __dep18, i = __dep19, x = __dep20, O = __dep21, A = __dep22, M = __dep23;
const R = __dep24, P = __dep25, I = __dep26, k = __dep27, B = __dep28, N = __dep29, j = __dep30, L = __dep31;
const D = __dep32, F = __dep33, _ = __dep34, U = __dep35, H = __dep36, G = __dep37, V = __dep38, W = __dep39;
const z = __dep40, K = __dep41;

interface DebugAircraft {
  dispose(): void;
  isDestroyed: boolean;
  moveTrait: { moveState: number };
  name: string;
  owner: { color: { asHex(): number } };
  pitch: number;
  position: { tile: unknown; tileElevation: number };
  roll: number;
  rules: { selectable: boolean };
  veteranTrait?: { veteranLevel: number };
  warpedOutTrait: { debugSetActive(value: boolean): void };
  yaw: number;
  zone: number;
}

interface AircraftTesterRenderable {
  selectionModel: {
    setControlGroupNumber(value: number): void;
    setSelectionLevel(value: number): void;
  };
}

interface DebugRules extends EntityTesterRules {
  aircraftRules: Map<string, unknown>;
}

interface DebugObjectFactory {
  create(type: unknown, name: string, rules: DebugRules, art: unknown): DebugAircraft;
}

interface DebugRenderableManager {
  getRenderableByGameObject(object: DebugAircraft): AircraftTesterRenderable | undefined;
  init(): void;
}

export class AircraftTester {
    static controlsEl: HTMLDivElement | undefined;
    static currentAircraft: DebugAircraft | undefined;
    static currentRenderable: AircraftTesterRenderable | undefined;
    static disposables: { add(...entries: unknown[]): unknown; dispose(): void } = new i.CompositeDisposable();
    static renderer: EntityTesterRenderer;
    static rules: DebugRules;
    static art: { hasObject(name: string, type: unknown): boolean };
    static images: unknown;
    static voxels: unknown;
    static voxelAnims: unknown;
    static theater: { tileSets: unknown };
    static uiAnimationLoop: { destroy(): void; start(): void };
    static world: { removeObject(object: DebugAircraft): void; spawnObject(object: DebugAircraft): void };
    static worldScene: EntityTesterWorldScene;
    static vxlGeometryPool: unknown;
    static listEl: HTMLDivElement;
    static timeoutId: ReturnType<typeof setTimeout> | undefined;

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
        new p.BoxedVar(!0),
        new p.BoxedVar(V.ShadowQuality.High),
      );
      (this.disposables.add(i),
        (i.scene.background = new THREE.Color(12632256)),
        l.IsoCoords.init({
          x: 0,
          y: 0,
        }),
        (this.theater = await h.Engine.loadTheater(v.TheaterType.Temperate)));
      var r = construct<DebugRules>(g.Rules, [h.Engine.getRules()]);
      ((this.rules = r),
        (this.art = construct<{ hasObject(name: string, type: unknown): boolean }>(y.Art, [r, h.Engine.getArt()])),
        (this.images = h.Engine.getImages()),
        (this.voxels = h.Engine.getVoxels()),
        (this.voxelAnims = h.Engine.getVoxelAnims()),
        this.buildBrowser(r.aircraftRules));
      let s = new W.CanvasMetrics(t.getCanvas(), window, t);
      (s.init(), this.disposables.add(s));
      const pointerEvents = construct<unknown>(C.PointerEvents, [
        t,
        {
          x: 0,
          y: 0,
        },
        document,
        s,
      ]);
      const cameraZoomControls = construct<{ init(): void }>(O.CameraZoomControls, [pointerEvents, i.cameraZoom]);
      (cameraZoomControls.init(), this.disposables.add(pointerEvents, cameraZoomControls), t.addScene(i));
      let n = (this.uiAnimationLoop = construct<{ destroy(): void; start(): void }>(m.UiAnimationLoop, [t]));
      (n.start(),
        (this.worldScene = i),
        (this.vxlGeometryPool = new H.VxlGeometryPool(new G.VxlGeometryCache())),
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
        this.worldScene.scene.add(i));
    }
    static selectAircraft(e: string): void {
      this.currentAircraft && (this.world.removeObject(this.currentAircraft), this.currentAircraft.dispose());
      const t = construct<{ color: { asHex(): number } }>(u.Player, ['Player']);
      (this.disposables.add(t), (t.color = this.rules.getMultiplayerColors().get('DarkRed')!));
      const alliances = construct<unknown>(b.Alliances, [construct<unknown>(S.PlayerList, [])]);
      const unitSelection = construct<unknown>(x.UnitSelection, []);
      const lighting = construct<unknown>(A.Lighting, []);
      this.disposables.add(lighting);
      const renderableFactory = construct<unknown>(T.RenderableFactory, [
          construct<unknown>(p.BoxedVar, [t]),
          unitSelection,
          alliances,
          this.rules,
          this.art,
          void 0,
          construct<unknown>(f.ImageFinder, [this.images, this.theater]),
          h.Engine.getPalettes(),
          this.voxels,
          this.voxelAnims,
          this.theater,
          this.worldScene.camera,
          lighting,
          construct<unknown>(_.LightingDirector, [lighting, this.renderer, construct<unknown>(p.BoxedVar, [1])]),
          construct<unknown>(p.BoxedVar, [!1]),
          construct<unknown>(p.BoxedVar, [!1]),
          construct<unknown>(p.BoxedVar, [2]),
          void 0,
          construct<unknown>(L.Strings, []),
          construct<unknown>(p.BoxedVar, [F.FlyerHelperMode.Selected]),
          construct<unknown>(p.BoxedVar, [!1]),
          construct<unknown>(U.VxlBuilderFactory, [this.vxlGeometryPool, !1, this.worldScene.camera]),
          new Map(),
        ]);
      const tiles = construct<unknown>(R.TileCollection, [[], null, this.rules.general, K.getRandomInt]);
      const tileOccupation = construct<unknown>(k.TileOccupation, [tiles]);
      const mapBounds = construct<unknown>(D.MapBounds, []);
      const bridges = construct<unknown>(B.Bridges, [this.theater.tileSets, tiles, tileOccupation, mapBounds, this.rules]);
      const n = (this.currentAircraft = construct<DebugObjectFactory>(M.ObjectFactory, [tiles, tileOccupation, bridges, construct<unknown>(p.BoxedVar, [0])]).create(
        P.ObjectType.Aircraft,
        e,
        this.rules,
        this.art,
      ));
      ((n.owner = t),
        (n.position.tile = {
          rx: 1,
          ry: 1,
          z: 0,
          rampType: 0,
        }));
      const o = (this.world = construct<{ removeObject(object: DebugAircraft): void; spawnObject(object: DebugAircraft): void }>(j.World, []));
      const renderableManager = construct<DebugRenderableManager>(N.RenderableManager, [o, this.worldScene, this.worldScene.camera, renderableFactory]);
      (renderableManager.init(), this.disposables.add(renderableManager), o.spawnObject(n));
      const c = (this.currentRenderable = renderableManager.getRenderableByGameObject(n)!);
      (c.selectionModel.setSelectionLevel(w.SelectionLevel.None),
        c.selectionModel.setControlGroupNumber(3),
        this.buildControls());
    }
    static buildControls() {
      this.controlsEl && document.body.removeChild(this.controlsEl);
      let e = (this.controlsEl = document.createElement('div'));
      ((e.style.position = 'absolute'),
        (e.style.left = '0'),
        (e.style.top = '0'),
        (e.style.width = '200px'),
        (e.style.padding = '5px'),
        (e.style.background = 'rgba(255, 255, 255, 0.5)'),
        (e.style.border = '1px black solid'),
        e.appendChild(document.createTextNode('Remap color:')));
      let t = this.rules.getMultiplayerColors(),
        r = document.createElement('select');
      ((r.style.display = 'block'),
        r.addEventListener('change', () => {
          this.currentAircraft!.owner.color = t.get(r.value)!;
        }),
        e.appendChild(r),
        t.forEach((e, t) => {
          let i = document.createElement('option');
          ((i.innerHTML = t),
            (i.value = t),
            (i.selected = e.asHex() === this.currentAircraft!.owner.color.asHex()),
            r.appendChild(i));
        }),
        e.appendChild(document.createTextNode('Selection level:')));
      let i = document.createElement('div');
      (e.appendChild(i),
        [w.SelectionLevel.None, w.SelectionLevel.Hover, w.SelectionLevel.Selected].forEach((e) => {
          let t = document.createElement('button');
          ((t.innerHTML = w.SelectionLevel[e]),
            (t.disabled = !this.currentAircraft!.rules.selectable),
            t.addEventListener('click', () => this.currentRenderable!.selectionModel.setSelectionLevel(e)),
            i.appendChild(t));
        }),
        e.appendChild(document.createTextNode('Veteran level:')));
      let s = document.createElement('div');
      (e.appendChild(s),
        this.currentAircraft!.veteranTrait &&
          [E.VeteranLevel.None, E.VeteranLevel.Veteran, E.VeteranLevel.Elite].forEach((e) => {
            let t = document.createElement('button');
            ((t.innerHTML = E.VeteranLevel[e]),
              t.addEventListener('click', () => (this.currentAircraft!.veteranTrait!.veteranLevel = e)),
              s.appendChild(t));
          }),
        e.appendChild(document.createTextNode('Rudder:')));
      let a = document.createElement('input');
      ((a.style.display = 'block'),
        (a.type = 'range'),
        (a.min = '-180'),
        (a.max = '180'),
        (a.value = '0'),
        a.addEventListener('input', () => {
          this.currentAircraft!.yaw = Number(a.value);
        }),
        e.appendChild(a));
      let n = document.createElement('input');
      ((n.style.display = 'block'),
        (n.type = 'range'),
        (n.min = '-180'),
        (n.max = '180'),
        (n.value = '0'),
        n.addEventListener('input', () => {
          this.currentAircraft!.pitch = Number(n.value);
        }),
        e.appendChild(n));
      let o = document.createElement('input');
      ((o.style.display = 'block'),
        (o.type = 'range'),
        (o.min = '-180'),
        (o.max = '180'),
        (o.value = '0'),
        o.addEventListener('input', () => {
          this.currentAircraft!.roll = Number(o.value);
        }),
        e.appendChild(o),
        e.appendChild(document.createTextNode('Height:')));
      let l = document.createElement('input');
      ((l.type = 'range'),
        (l.min = '0'),
        (l.max = '2560'),
        (l.value = '0'),
        (l.style.display = 'block'),
        l.addEventListener('input', () => {
          this.currentAircraft!.position.tileElevation = d.Coords.worldToTileHeight(Number(l.value));
        }),
        e.appendChild(l),
        e.appendChild(document.createTextNode('isMoving:')));
      let c = document.createElement('input');
      ((c.type = 'checkbox'),
        (c.style.display = 'block'),
        c.addEventListener('change', (e) => {
          var t = (e.target as HTMLInputElement).checked;
          ((this.currentAircraft!.moveTrait.moveState = t ? I.MoveState.Moving : I.MoveState.Idle),
            (this.currentAircraft!.zone = t ? z.ZoneType.Air : z.ZoneType.Ground));
        }),
        e.appendChild(c),
        e.appendChild(document.createTextNode('Warped out:')));
      let h = document.createElement('input');
      ((h.type = 'checkbox'),
        (h.style.display = 'block'),
        h.addEventListener('change', (e) => {
          this.currentAircraft!.warpedOutTrait.debugSetActive((e.target as HTMLInputElement).checked);
        }),
        e.appendChild(h));
      let u = document.createElement('button');
      ((u.style.display = 'block'),
        (u.style.color = 'red'),
        (u.innerHTML = 'DESTROY'),
        u.addEventListener('click', async () => {
          ((this.currentAircraft!.isDestroyed = !0),
            this.world.removeObject(this.currentAircraft!),
            this.currentAircraft!.dispose(),
            (this.currentAircraft = void 0),
            document.body.removeChild(this.controlsEl!),
            (this.controlsEl = void 0));
        }),
        e.appendChild(u),
        document.body.appendChild(e));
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
        i.appendChild(document.createTextNode('Aircraft types:')));
      let t = [...e.keys()].filter((e) => this.art.hasObject(e, P.ObjectType.Aircraft)).sort();
      (t.forEach((e) => {
        let t = document.createElement('a');
        ((t.style.display = 'block'),
          (t.textContent = e),
          t.setAttribute('href', 'javascript:;'),
          t.addEventListener('click', () => {
            (console.log('Selected aircraft', e), this.selectAircraft(e));
          }),
          i.appendChild(t));
      }),
        document.body.appendChild(i),
        setTimeout(() => {
          this.selectAircraft(t[0]!);
        }, 50));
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
