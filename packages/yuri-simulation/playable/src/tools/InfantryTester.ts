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
import * as __dep13 from '../game/gameobject/unit/ZoneType';
import * as __dep14 from '../game/type/SpeedType';
import * as __dep15 from '../game/gameobject/infantry/StanceType';
import * as __dep16 from '../game/gameobject/infantry/InfDeathType';
import * as __dep17 from '../game/Alliances';
import * as __dep18 from '../game/PlayerList';
import * as __dep19 from '../game/gameobject/selection/SelectionLevel';
import * as __dep20 from '../game/gameobject/unit/VeteranLevel';
import * as __dep21 from '../gui/PointerEvents';
import * as __dep22 from '../util/disposable/CompositeDisposable';
import * as __dep23 from '../game/gameobject/selection/UnitSelection';
import * as __dep24 from './CameraZoomControls';
import * as __dep25 from '../engine/Lighting';
import * as __dep26 from '../game/gameobject/ObjectFactory';
import * as __dep27 from '../game/map/TileCollection';
import * as __dep28 from '../engine/type/ObjectType';
import * as __dep29 from '../game/gameobject/trait/MoveTrait';
import * as __dep30 from '../game/map/TileOccupation';
import * as __dep31 from '../game/map/Bridges';
import * as __dep32 from '../data/Strings';
import * as __dep33 from '../game/map/MapBounds';
import * as __dep34 from '../engine/renderable/entity/unit/FlyerHelperMode';
import * as __dep35 from '../engine/gfx/lighting/LightingDirector';
import * as __dep36 from '../game/World';
import * as __dep37 from '../engine/RenderableManager';
import * as __dep38 from '../engine/renderable/builder/VxlBuilderFactory';
import * as __dep39 from '../engine/renderable/builder/vxlGeometry/VxlGeometryPool';
import * as __dep40 from '../engine/gfx/geometry/VxlGeometryCache';
import * as __dep41 from '../engine/renderable/entity/unit/ShadowQuality';
import * as __dep42 from '../gui/CanvasMetrics';
import * as __dep43 from '../util/math';
import { asEntityTesterWorldSceneFactory, constructEntityTesterRuntime as construct, type EntityTesterRenderer, type EntityTesterRules, type EntityTesterSelectableRenderable, type EntityTesterWorldScene } from './EntityTesterTypes';

const o = __dep0, h = __dep1, l = __dep2, u = __dep3, c = __dep4, d = __dep5, r = __dep6, g = __dep7;
const p = __dep8, m = __dep9, f = __dep10, y = __dep11, T = __dep12, s = __dep13, a = __dep14, n = __dep15;
const v = __dep16, b = __dep17, S = __dep18, w = __dep19, E = __dep20, C = __dep21, i = __dep22, x = __dep23;
const O = __dep24, A = __dep25, M = __dep26, R = __dep27, P = __dep28, I = __dep29, k = __dep30, B = __dep31;
const N = __dep32, j = __dep33, L = __dep34, D = __dep35, F = __dep36, _ = __dep37, U = __dep38, H = __dep39;
const G = __dep40, V = __dep41, W = __dep42, z = __dep43;

interface DebugInfantry {
  direction: number;
  dispose(): void;
  infDeathType: number;
  isDestroyed: boolean;
  isDisposed: boolean;
  isFiring: boolean;
  isPanicked: boolean;
  moveTrait: { moveState: number };
  owner: { color: { asHex(): number } };
  position: { subCell: number; tile: unknown };
  rules: { consideredAircraft: boolean; deployer: boolean; fearless: boolean; fraidycat: boolean; isHuman: boolean; primary: unknown; speedType: number };
  stance: number;
  veteranTrait?: { veteranLevel: number };
  warpedOutTrait: { debugSetActive(value: boolean): void };
  zone: number;
}
interface DebugRules extends EntityTesterRules { infantryRules: Map<string, unknown>; }
interface DebugFactory { create(type: unknown, name: string, rules: DebugRules, art: unknown): DebugInfantry; }
interface DebugManager { getRenderableByGameObject(object: DebugInfantry): EntityTesterSelectableRenderable | undefined; init(): void; }

export class InfantryTester {
    static controlsEl: HTMLDivElement | undefined;
    static currentInfantry: DebugInfantry | undefined;
    static currentRenderable: EntityTesterSelectableRenderable | undefined;
    static disposables: { add(...entries: unknown[]): unknown; dispose(): void } = new i.CompositeDisposable();
    static renderer: EntityTesterRenderer;
    static rules: DebugRules;
    static art: { hasObject(name: string, type: unknown): boolean };
    static images: unknown;
    static theater: { tileSets: unknown };
    static uiAnimationLoop: { destroy(): void; start(): void };
    static world: { removeObject(object: DebugInfantry): void; spawnObject(object: DebugInfantry): void };
    static worldScene: EntityTesterWorldScene;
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
        new g.BoxedVar(!0),
        new g.BoxedVar(V.ShadowQuality.High),
      );
      (this.disposables.add(i),
        (i.scene.background = new THREE.Color(12632256)),
        l.IsoCoords.init({
          x: 0,
          y: 0,
        }),
        (this.theater = await h.Engine.loadTheater(T.TheaterType.Snow)));
      var r = construct<DebugRules>(d.Rules, [h.Engine.getRules()]);
      ((this.rules = r),
        (this.art = construct<{ hasObject(name: string, type: unknown): boolean }>(f.Art, [r, h.Engine.getArt()])),
        (this.images = h.Engine.getImages()),
        this.buildBrowser(r.infantryRules));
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
      (this.disposables.add(cameraZoomControls, pointerEvents), cameraZoomControls.init(), t.addScene(i));
      let n = (this.uiAnimationLoop = construct<{ destroy(): void; start(): void }>(p.UiAnimationLoop, [t]));
      (n.start(), (this.worldScene = i), this.addGrid());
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
    static selectInfantry(e: string): void {
      this.currentInfantry &&
        !this.currentInfantry.isDisposed &&
        (this.world.removeObject(this.currentInfantry), this.currentInfantry.dispose());
      const t = construct<{ color: { asHex(): number } }>(u.Player, ['Player']);
      (this.disposables.add(t), (t.color = this.rules.getMultiplayerColors().get('DarkRed')!));
      const alliances = construct<unknown>(b.Alliances, [construct<unknown>(S.PlayerList, [])]);
      const unitSelection = construct<unknown>(x.UnitSelection, []);
      const lighting = construct<unknown>(A.Lighting, []);
      this.disposables.add(lighting);
      const renderableFactory = construct<unknown>(y.RenderableFactory, [
          construct<unknown>(g.BoxedVar, [t]),
          unitSelection,
          alliances,
          this.rules,
          this.art,
          void 0,
          construct<unknown>(m.ImageFinder, [this.images, this.theater]),
          h.Engine.getPalettes(),
          null,
          null,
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
          construct<unknown>(U.VxlBuilderFactory, [construct<unknown>(H.VxlGeometryPool, [construct<unknown>(G.VxlGeometryCache, [])]), !1, this.worldScene.camera]),
          new Map(),
        ]);
      const tiles = construct<unknown>(R.TileCollection, [[], null, this.rules.general, z.getRandomInt]);
      const tileOccupation = construct<unknown>(k.TileOccupation, [tiles]);
      const mapBounds = construct<unknown>(j.MapBounds, []);
      const bridges = construct<unknown>(B.Bridges, [this.theater.tileSets, tiles, tileOccupation, mapBounds, this.rules]);
      const n = (this.currentInfantry = construct<DebugFactory>(M.ObjectFactory, [tiles, tileOccupation, bridges, construct<unknown>(g.BoxedVar, [1])]).create(
        P.ObjectType.Infantry,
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
      const o = (this.world = construct<{ removeObject(object: DebugInfantry): void; spawnObject(object: DebugInfantry): void }>(F.World, []));
      const renderableManager = construct<DebugManager>(_.RenderableManager, [o, this.worldScene, this.worldScene.camera, renderableFactory]);
      (renderableManager.init(), this.disposables.add(renderableManager), o.spawnObject(n));
      const c = (this.currentRenderable = renderableManager.getRenderableByGameObject(n)!);
      (c.selectionModel.setSelectionLevel(w.SelectionLevel.Selected),
        c.selectionModel.setControlGroupNumber(3),
        this.buildControls());
    }
    static buildControls(): void {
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
      let t = new Map(this.rules.getMultiplayerColors()),
        r = document.createElement('select');
      ((r.style.display = 'block'),
        r.addEventListener('change', () => {
          this.currentInfantry!.owner.color = t.get(r.value)!;
        }),
        e.appendChild(r),
        t.forEach((e, t) => {
          let i = document.createElement('option');
          ((i.innerHTML = t),
            (i.value = t),
            (i.selected = e.asHex() === this.currentInfantry!.owner.color.asHex()),
            r.appendChild(i));
        }),
        e.appendChild(document.createTextNode('Selection level:')));
      let i = document.createElement('div');
      (e.appendChild(i),
        [w.SelectionLevel.None, w.SelectionLevel.Hover, w.SelectionLevel.Selected].forEach((e) => {
          let t = document.createElement('button');
          ((t.innerHTML = w.SelectionLevel[e]),
            t.addEventListener('click', () => this.currentRenderable!.selectionModel.setSelectionLevel(e)),
            i.appendChild(t));
        }),
        e.appendChild(document.createTextNode('Veteran level:')));
      let s = document.createElement('div');
      (e.appendChild(s),
        this.currentInfantry!.veteranTrait &&
          [E.VeteranLevel.None, E.VeteranLevel.Veteran, E.VeteranLevel.Elite].forEach((e) => {
            let t = document.createElement('button');
            ((t.innerHTML = E.VeteranLevel[e]),
              t.addEventListener('click', () => (this.currentInfantry!.veteranTrait!.veteranLevel = e)),
              s.appendChild(t));
          }),
        e.appendChild(document.createTextNode('SubCell:')));
      let a = document.createElement('select');
      ((a.style.display = 'block'),
        a.addEventListener('change', () => {
          this.currentInfantry!.position.subCell = Number(a.value);
        }),
        e.appendChild(a));
      for (let h = 0; h < 5; ++h) {
        let e = document.createElement('option');
        ((e.innerHTML = '' + h), (e.value = '' + h), a.appendChild(e));
      }
      (e.appendChild(document.createTextNode('Zone:')),
        this.createZoneSelect(e),
        e.appendChild(document.createTextNode('Stance:')),
        this.createStanceSelect(e),
        e.appendChild(document.createTextNode('isMoving:')));
      let n = document.createElement('input');
      ((n.type = 'checkbox'),
        (n.style.display = 'block'),
        n.addEventListener('change', (e) => {
          this.currentInfantry!.moveTrait.moveState = (e.target as HTMLInputElement).checked ? I.MoveState.Moving : I.MoveState.Idle;
        }),
        e.appendChild(n),
        e.appendChild(document.createTextNode('isFiring:')));
      let o = document.createElement('input');
      ((o.type = 'checkbox'),
        (o.disabled = !this.currentInfantry!.rules.primary),
        (o.style.display = 'block'),
        o.addEventListener('change', (e) => {
          this.currentInfantry!.isFiring = (e.target as HTMLInputElement).checked;
        }),
        e.appendChild(o),
        e.appendChild(document.createTextNode('isPanicked:')));
      let l = document.createElement('input');
      ((l.type = 'checkbox'),
        (l.disabled = !this.currentInfantry!.rules.fraidycat),
        (l.style.display = 'block'),
        l.addEventListener('change', (e) => {
          this.currentInfantry!.isPanicked = (e.target as HTMLInputElement).checked;
        }),
        e.appendChild(l),
        e.appendChild(document.createTextNode('Warped out:')));
      let c = document.createElement('input');
      ((c.type = 'checkbox'),
        (c.style.display = 'block'),
        c.addEventListener('change', (e) => {
          this.currentInfantry!.warpedOutTrait.debugSetActive((e.target as HTMLInputElement).checked);
        }),
        e.appendChild(c),
        this.createDeathSelect(e),
        document.body.appendChild(e));
    }
    static createZoneSelect(e: HTMLElement): void {
      let t = document.createElement('select');
      ((t.style.display = 'block'),
        t.addEventListener('change', () => {
          this.currentInfantry!.zone = Number(t.value);
        }),
        e.appendChild(t));
      let i = document.createElement('option');
      if (
        ((i.value = '' + s.ZoneType.Ground),
        (i.innerHTML = s.ZoneType[s.ZoneType.Ground]),
        t.appendChild(i),
        this.currentInfantry!.rules.consideredAircraft)
      ) {
        let e = document.createElement('option');
        ((e.value = '' + s.ZoneType.Air), (e.innerHTML = s.ZoneType[s.ZoneType.Air]), t.appendChild(e));
      }
      if (this.currentInfantry!.rules.speedType === a.SpeedType.Amphibious) {
        let e = document.createElement('option');
        ((e.value = '' + s.ZoneType.Water), (e.innerHTML = s.ZoneType[s.ZoneType.Water]), t.appendChild(e));
      }
    }
    static createStanceSelect(e: HTMLElement): void {
      let t = document.createElement('select');
      ((t.style.display = 'block'),
        t.addEventListener('change', () => {
          this.currentInfantry!.stance = Number(t.value);
        }),
        e.appendChild(t));
      let i = document.createElement('option');
      ((i.value = '' + n.StanceType.None), (i.innerHTML = n.StanceType[n.StanceType.None]), t.appendChild(i));
      let r = document.createElement('option');
      ((r.value = '' + n.StanceType.Guard), (r.innerHTML = n.StanceType[n.StanceType.Guard]), t.appendChild(r));
      let s = document.createElement('option');
      ((s.value = '' + n.StanceType.Paradrop), (s.innerHTML = n.StanceType[n.StanceType.Paradrop]), t.appendChild(s));
      let a = document.createElement('option');
      if (
        ((a.value = '' + n.StanceType.Cheer),
        (a.innerHTML = n.StanceType[n.StanceType.Cheer]),
        t.appendChild(a),
        !this.currentInfantry!.rules.fearless)
      ) {
        let e = document.createElement('option');
        ((e.value = '' + n.StanceType.Prone), (e.innerHTML = n.StanceType[n.StanceType.Prone]), t.appendChild(e));
      }
      if (this.currentInfantry!.rules.deployer) {
        let e = document.createElement('option');
        ((e.value = '' + n.StanceType.Deployed), (e.innerHTML = n.StanceType[n.StanceType.Deployed]), t.appendChild(e));
      }
    }
    static createDeathSelect(e: HTMLElement): void {
      e.appendChild(document.createTextNode('Death'));
      let t = document.createElement('select'),
        i = 1,
        r = v.InfDeathType[i];
      for (; void 0 !== r; ) {
        let e = document.createElement('option');
        ((e.innerHTML = r),
          (e.value = '' + i),
          (e.disabled =
            !this.currentInfantry!.rules.isHuman && ![v.InfDeathType.Gunfire, v.InfDeathType.Explode].includes(i)),
          t.appendChild(e),
          (r = v.InfDeathType[++i]));
      }
      e.appendChild(t);
      let s = document.createElement('button');
      ((s.style.display = 'block'),
        (s.style.color = 'red'),
        (s.innerHTML = 'KILL'),
        s.addEventListener('click', async () => {
          ((this.currentInfantry!.isDestroyed = !0),
            (this.currentInfantry!.infDeathType = Number(t.value)),
            this.world.removeObject(this.currentInfantry!),
            this.currentInfantry!.dispose(),
            document.body.removeChild(this.controlsEl!),
            (this.controlsEl = void 0));
        }),
        e.appendChild(s));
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
        (i.style.width = '200px'),
        (i.style.background = 'rgba(255, 255, 255, 0.5)'),
        (i.style.border = '1px black solid'),
        i.appendChild(document.createTextNode('Infantry types:')));
      let t = [...e.keys()].filter((e) => this.art.hasObject(e, P.ObjectType.Infantry)).sort();
      (t.forEach((e) => {
        let t = document.createElement('a');
        ((t.style.display = 'block'),
          (t.textContent = e),
          t.setAttribute('href', 'javascript:;'),
          t.addEventListener('click', () => {
            (console.log('Selected infantry', e), this.selectInfantry(e));
          }),
          i.appendChild(t));
      }),
        document.body.appendChild(i),
        setTimeout(() => {
          (this.selectInfantry(t[0]!), this.animateInfantry());
        }, 50));
    }
    static animateInfantry(): void {
      (this.currentInfantry!.isDisposed || (this.currentInfantry!.direction = (this.currentInfantry!.direction + 1) % 360),
        setTimeout(() => this.animateInfantry(), 50));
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
