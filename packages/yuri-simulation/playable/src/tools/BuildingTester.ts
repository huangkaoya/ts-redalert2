import * as __dep0 from '../engine/gfx/Renderer';
import * as __dep1 from '../engine/Engine';
import * as __dep2 from '../engine/IsoCoords';
import * as __dep3 from '../engine/TheaterType';
import * as __dep4 from '../game/Player';
import * as __dep5 from '../engine/renderable/entity/building/DamageType';
import * as __dep6 from '../engine/renderable/entity/building/AnimationType';
import * as __dep7 from '../engine/renderable/WorldScene';
import * as __dep8 from '../game/rules/Rules';
import * as __dep9 from '../engine/renderable/entity/map/MapGrid';
import * as __dep10 from '../util/BoxedVar';
import * as __dep11 from '../engine/UiAnimationLoop';
import * as __dep12 from '../engine/ImageFinder';
import * as __dep13 from '../game/art/Art';
import * as __dep14 from '../engine/renderable/entity/RenderableFactory';
import * as __dep15 from '../util/Color';
import * as __dep16 from '../game/gameobject/selection/SelectionLevel';
import * as __dep17 from '../game/Alliances';
import * as __dep18 from '../game/PlayerList';
import * as __dep19 from '../game/gameobject/ObjectFactory';
import * as __dep20 from '../engine/type/ObjectType';
import * as __dep21 from '../gui/PointerEvents';
import * as __dep22 from '../util/disposable/CompositeDisposable';
import * as __dep23 from '../game/gameobject/selection/UnitSelection';
import * as __dep24 from './CameraZoomControls';
import * as __dep25 from '../game/gameobject/Infantry';
import * as __dep26 from '../engine/Lighting';
import * as __dep27 from '../game/map/TileCollection';
import * as __dep28 from '../game/map/TileOccupation';
import * as __dep29 from '../game/map/Bridges';
import * as __dep30 from '../data/Strings';
import * as __dep31 from '../game/gameobject/trait/AutoRepairTrait';
import * as __dep32 from '../game/map/MapBounds';
import * as __dep33 from '../engine/renderable/entity/unit/FlyerHelperMode';
import * as __dep34 from '../engine/gfx/lighting/LightingDirector';
import * as __dep35 from '../game/World';
import * as __dep36 from '../engine/RenderableManager';
import * as __dep37 from '../engine/renderable/builder/VxlBuilderFactory';
import * as __dep38 from '../engine/renderable/builder/vxlGeometry/VxlGeometryPool';
import * as __dep39 from '../engine/gfx/geometry/VxlGeometryCache';
import * as __dep40 from '../engine/renderable/entity/unit/ShadowQuality';
import * as __dep41 from '../gui/CanvasMetrics';
import * as __dep42 from '../util/math';
import type {
  BuildingTesterGameObject,
  BuildingTesterObjectFactory,
  BuildingTesterRenderable,
  BuildingTesterRenderableManager,
} from '../engine/renderable/entity/BuildingTypes';
import {
  constructEntityTesterRuntime as construct,
  type EntityTesterColor,
  type EntityTesterRenderer,
  type EntityTesterRules,
  type EntityTesterWorldScene,
  asEntityTesterWorldSceneFactory,
} from './EntityTesterTypes';

const o = __dep0, u = __dep1, l = __dep2, c = __dep3, d = __dep4, p = __dep5, s = __dep6, h = __dep7;
const g = __dep8, r = __dep9, m = __dep10, f = __dep11, y = __dep12, T = __dep13, v = __dep14, b = __dep15;
const S = __dep16, w = __dep17, E = __dep18, C = __dep19, x = __dep20, O = __dep21, i = __dep22, A = __dep23;
const M = __dep24, a = __dep25, R = __dep26, P = __dep27, I = __dep28, k = __dep29, B = __dep30, N = __dep31;
const j = __dep32, L = __dep33, D = __dep34, F = __dep35, _ = __dep36, U = __dep37, H = __dep38, G = __dep39;
const V = __dep40, W = __dep41, z = __dep42;

interface DebugRules extends EntityTesterRules {
  audioVisual: { conditionRed: number; conditionYellow: number };
  buildingRules: Map<string, unknown>;
  getBuilding(name: string): { constructionYard: boolean; techLevel: number };
  getObject(name: string, type: unknown): unknown;
}
type DebugBuilding = BuildingTesterGameObject<EntityTesterColor>;
type DebugRenderable = BuildingTesterRenderable;
type DebugObjectFactory = BuildingTesterObjectFactory<DebugRules, unknown, EntityTesterColor>;
type DebugRenderableManager = BuildingTesterRenderableManager<DebugBuilding, DebugRenderable>;

export class BuildingTester {
    static animButtonsWrap: HTMLDivElement;
    static controlsElement: HTMLDivElement | undefined;
    static currentBuilding: DebugBuilding | undefined;
    static currentRenderable: DebugRenderable | undefined;
    static disposables: { add(...entries: unknown[]): unknown; dispose(): void } = new i.CompositeDisposable();
    static renderer: EntityTesterRenderer;
    static rules: DebugRules;
    static art: unknown;
    static images: unknown;
    static voxels: unknown;
    static voxelAnims: unknown;
    static theater: { tileSets: unknown };
    static uiAnimationLoop: { destroy(): void; start(): void };
    static world: { removeObject(object: DebugBuilding): void; spawnObject(object: DebugBuilding): void };
    static worldScene: EntityTesterWorldScene;
    static vxlGeometryPool: unknown;
    static listEl: HTMLDivElement;
    static occupiedButtonsWrap: HTMLDivElement;

    static async main(e: unknown): Promise<void> {
      let t = (this.renderer = construct<EntityTesterRenderer>(o.Renderer, [800, 600]));
      (t.init(document.body), t.initStats(document.body));
      let i = asEntityTesterWorldSceneFactory(h.WorldScene.factory)(
        {
          x: 0,
          y: 0,
          width: 800,
          height: 600,
        },
        new m.BoxedVar(!0),
        new m.BoxedVar(V.ShadowQuality.High),
      );
      (this.disposables.add(i),
        (i.scene.background = new THREE.Color(12632256)),
        l.IsoCoords.init({
          x: 0,
          y: 0,
        }),
        (this.theater = await u.Engine.loadTheater(c.TheaterType.Snow)));
      var r = construct<DebugRules>(g.Rules, [u.Engine.getRules()]);
      (this.buildBrowser(r.buildingRules),
        (this.rules = r),
        (this.art = construct<unknown>(T.Art, [r, u.Engine.getArt()])),
        (this.images = u.Engine.getImages()),
        (this.voxels = u.Engine.getVoxels()),
        (this.voxelAnims = u.Engine.getVoxelAnims()));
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
      let n = (this.uiAnimationLoop = construct<{ destroy(): void; start(): void }>(f.UiAnimationLoop, [t]));
      (n.start(),
        (this.worldScene = i),
        (this.vxlGeometryPool = construct<unknown>(H.VxlGeometryPool, [construct<unknown>(G.VxlGeometryCache, [])])),
        this.addGrid());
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
    static selectBuilding(e: string): void {
      this.currentRenderable &&
        !this.currentBuilding!.isDisposed &&
        (this.world.removeObject(this.currentBuilding!), this.currentBuilding!.dispose());
      const buildingRules = this.rules.getBuilding(e);
      const i = construct<{ color: EntityTesterColor }>(d.Player, ['Player']);
      (this.disposables.add(i),
        (i.color =
          -1 !== buildingRules.techLevel || buildingRules.constructionYard
            ? this.rules.getMultiplayerColors().get('DarkRed')!
            : construct<EntityTesterColor>(b.Color, [255, 255, 255]))!);
      const playerList = construct<{ addPlayer(player: unknown): void }>(E.PlayerList, []);
      playerList.addPlayer(i);
      const alliances = construct<unknown>(w.Alliances, [playerList]);
      const unitSelection = construct<unknown>(A.UnitSelection, []);
      const lighting = construct<unknown>(R.Lighting, []);
      this.disposables.add(lighting);
      const renderableFactory = construct<unknown>(v.RenderableFactory, [
        construct<unknown>(m.BoxedVar, [i]),
        unitSelection,
        alliances,
        this.rules,
        this.art,
        void 0,
        construct<unknown>(y.ImageFinder, [this.images, this.theater]),
        u.Engine.getPalettes(),
        this.voxels,
        this.voxelAnims,
        this.theater,
        this.worldScene.camera,
        lighting,
        construct<unknown>(D.LightingDirector, [lighting, this.renderer, construct<unknown>(m.BoxedVar, [1])]),
        construct<unknown>(m.BoxedVar, [!1]),
        construct<unknown>(m.BoxedVar, [!1]),
        construct<unknown>(m.BoxedVar, [2]),
        void 0,
        construct<unknown>(B.Strings, [{
          TXT_PRIMARY: 'Primary',
        }]),
        construct<unknown>(m.BoxedVar, [L.FlyerHelperMode.Selected]),
        construct<unknown>(m.BoxedVar, [!1]),
        construct<unknown>(U.VxlBuilderFactory, [this.vxlGeometryPool, !1, this.worldScene.camera]),
        new Map(),
      ]);
      const tiles = construct<unknown>(P.TileCollection, [[], null, this.rules.general, z.getRandomInt]);
      const tileOccupation = construct<unknown>(I.TileOccupation, [tiles]);
      const mapBounds = construct<unknown>(j.MapBounds, []);
      const bridges = construct<unknown>(k.Bridges, [this.theater.tileSets, tiles, tileOccupation, mapBounds, this.rules]);
      const o = (this.currentBuilding = construct<DebugObjectFactory>(C.ObjectFactory, [tiles, tileOccupation, bridges, construct<unknown>(m.BoxedVar, [1])]).create(
        x.ObjectType.Building,
        e,
        this.rules,
        this.art,
      ));
      ((o.owner = i),
        (o.position.tile = {
          rx: 1,
          ry: 1,
          z: 0,
          rampType: 0,
        }),
        o.position.setCenterOffset(o.getFoundationCenterOffset()));
      const l = (this.world = construct<{ removeObject(object: DebugBuilding): void; spawnObject(object: DebugBuilding): void }>(F.World, []));
      const renderableManager = construct<DebugRenderableManager>(_.RenderableManager, [l, this.worldScene, this.worldScene.camera, renderableFactory]);
      (renderableManager.init(), this.disposables.add(renderableManager), l.spawnObject(o));
      const h = (this.currentRenderable = renderableManager.getRenderableByGameObject(o)!);
      (h.selectionModel.setSelectionLevel(S.SelectionLevel.Selected),
        this.currentRenderable!.selectionModel.setControlGroupNumber(3),
        setTimeout(() => {
          (this.buildBuildingControls(), this.createAnimButtons(), this.createOccupiedButtons());
        }, 50));
    }
    static selectAnimation(e: number): void {
      this.currentRenderable && this.currentRenderable.setAnimation(e, performance.now());
    }
    static stopCurrentAnimation(): void {
      this.currentRenderable && this.currentRenderable.endCurrentAnimation();
    }
    static setDamageType(e: number): void {
      this.currentBuilding!.healthTrait.health = e
        ? 100 *
          (e === p.DamageType.CONDITION_YELLOW ? BuildingTester.rules.audioVisual.conditionYellow : BuildingTester.rules.audioVisual.conditionRed)
        : 100;
    }
    static setActiveState(e: boolean): void {
      this.currentRenderable && this.currentRenderable.setPowered(e);
    }
    static createAnimButtons(): void {
      let t = this.animButtonsWrap;
      t.innerHTML = '';
      for (let r of [
        s.AnimationType.IDLE,
        s.AnimationType.PRODUCTION,
        s.AnimationType.BUILDUP,
        s.AnimationType.UNBUILD,
        s.AnimationType.SUPER_CHARGE_START,
        s.AnimationType.SPECIAL_REPAIR_START,
        s.AnimationType.SPECIAL_SHOOT,
        s.AnimationType.SPECIAL_DOCKING,
        s.AnimationType.FACTORY_DEPLOYING,
        s.AnimationType.FACTORY_ROOF_DEPLOYING,
      ]) {
        let e = document.createElement('button');
        if (
          ((e.innerHTML = s.AnimationType[r]),
          (e.style.display = 'block'),
          e.addEventListener('click', () => this.selectAnimation(r)),
          !this.currentRenderable)
        )
          throw new Error('Must build anim buttons after a building is selected');
        var i = !this.currentRenderable!.hasAnimation(r);
        ((e.disabled = i), (e.style.opacity = i ? '.5' : '1'), t.appendChild(e));
      }
    }
    static createOccupiedButtons(): void {
      let e = this.occupiedButtonsWrap;
      e.innerHTML = '';
      let t = document.createElement('select');
      ((t.disabled = !this.currentBuilding!.garrisonTrait),
        (t.style.display = 'block'),
        t.addEventListener('change', () => {
          this.currentBuilding!.garrisonTrait!.units = new Array(Number(t.value))
            .fill(0)
            .map(() => construct<unknown>(a.Infantry, ['dummy', this.rules.getObject('E1', x.ObjectType.Infantry), null]));
        }));
      for (let i = 0; i < this.currentBuilding!.rules.maxNumberOccupants + 1; i++) {
        let e = document.createElement('option');
        ((e.innerHTML = String(i)), (e.value = String(i)), (e.selected = 0 === i), t.appendChild(e));
      }
      e.appendChild(t);
    }
    static buildBuildingControls(): void {
      this.controlsElement && document.body.removeChild(this.controlsElement);
      let e = (this.controlsElement = document.createElement('div'));
      ((e.style.position = 'absolute'),
        (e.style.left = '0'),
        (e.style.top = '0'),
        (e.style.width = '220px'),
        (e.style.padding = '5px'),
        (e.style.background = 'rgba(255, 255, 255, 0.5)'),
        (e.style.border = '1px black solid'),
        e.appendChild(document.createTextNode('Remap color:')));
      let t = new Map<string, EntityTesterColor>(this.rules.getMultiplayerColors());
      t.set('None', construct<EntityTesterColor>(b.Color, [255, 255, 255]));
      let r = document.createElement('select');
      ((r.style.display = 'block'),
        r.addEventListener('change', () => {
          this.currentBuilding!.owner.color = t.get(r.value)!;
        }),
        e.appendChild(r),
        t.forEach((e, t) => {
          let i = document.createElement('option');
          ((i.innerHTML = t),
            (i.value = t),
            (i.selected = e.asHex() === this.currentBuilding!.owner.color.asHex()),
            r.appendChild(i));
        }),
        e.appendChild(document.createTextNode('Selection level:')));
      let i = document.createElement('div');
      (e.appendChild(i),
        [S.SelectionLevel.None, S.SelectionLevel.Hover, S.SelectionLevel.Selected].forEach((e) => {
          let t = document.createElement('button');
          ((t.innerHTML = S.SelectionLevel[e]),
            (t.disabled = e === S.SelectionLevel.Selected && !this.currentBuilding!.rules.selectable),
            t.addEventListener('click', () => this.currentRenderable!.selectionModel.setSelectionLevel(e)),
            i.appendChild(t));
        }),
        e.appendChild(document.createTextNode('Animation type:')));
      var s = (this.animButtonsWrap = document.createElement('div'));
      e.appendChild(s);
      let a = document.createElement('button');
      ((a.innerHTML = 'Stop current'),
        (a.style.display = 'block'),
        a.addEventListener('click', () => this.stopCurrentAnimation()),
        e.appendChild(a),
        e.appendChild(document.createTextNode('Occupants:')));
      s = this.occupiedButtonsWrap = document.createElement('div');
      (e.appendChild(s), e.appendChild(document.createTextNode('Damage type:')));
      let n = document.createElement('button');
      ((n.innerHTML = 'NORMAL'),
        (n.style.display = 'block'),
        n.addEventListener('click', () => this.setDamageType(p.DamageType.NORMAL)),
        e.appendChild(n));
      let o = document.createElement('button');
      ((o.innerHTML = 'YELLOW'),
        (o.style.display = 'block'),
        o.addEventListener('click', () => this.setDamageType(p.DamageType.CONDITION_YELLOW)),
        e.appendChild(o));
      let l = document.createElement('button');
      ((l.innerHTML = 'RED'),
        (l.style.display = 'block'),
        l.addEventListener('click', () => this.setDamageType(p.DamageType.CONDITION_RED)),
        e.appendChild(l));
      let c = document.createElement('button');
      ((c.innerHTML = 'DESTROYED'),
        (c.style.display = 'block'),
        c.addEventListener('click', async () => {
          ((this.currentBuilding!.isDestroyed = !0),
            (this.currentBuilding!.healthTrait.health = 0),
            this.world.removeObject(this.currentBuilding!),
            this.currentBuilding!.dispose(),
            document.body.removeChild(this.controlsElement!),
            (this.controlsElement = void 0));
        }),
        e.appendChild(c));
      let h = document.createElement('button');
      ((h.innerHTML = 'Toggle repair'),
        (h.style.display = 'block'),
        h.addEventListener('click', () => {
          let e = this.currentBuilding!.traits.get(N.AutoRepairTrait);
          e.setDisabled(!e.isDisabled());
        }),
        e.appendChild(h),
        e.appendChild(document.createTextNode('Powered state:')));
      let u = document.createElement('button');
      ((u.innerHTML = 'INACTIVE'),
        (u.style.display = 'block'),
        u.addEventListener('click', () => this.setActiveState(!1)),
        e.appendChild(u));
      let d = document.createElement('button');
      ((d.innerHTML = 'ACTIVE'),
        (d.style.display = 'block'),
        d.addEventListener('click', () => this.setActiveState(!0)),
        e.appendChild(d),
        e.appendChild(document.createTextNode('Warped out:')));
      let g = document.createElement('input');
      ((g.type = 'checkbox'),
        (g.style.display = 'block'),
        g.addEventListener('change', (e) => {
          this.currentBuilding!.warpedOutTrait.debugSetActive((e.target as HTMLInputElement).checked);
        }),
        e.appendChild(g),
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
        i.appendChild(document.createTextNode('Building types:')));
      let r: string[] = [];
      (e.forEach((e, t) => {
        -1 !== ['AMMOCRAT', 'GADUMY', 'GAGREEN', 'CAARMR'].indexOf(t) ||
          /^CASIN/.exec(t) ||
          /^CITY/.exec(t) ||
          r.push(t);
      }),
        r.sort(),
        r.forEach((e) => {
          let t = document.createElement('a');
          ((t.style.display = 'block'),
            (t.textContent = e),
            t.setAttribute('href', 'javascript:;'),
            t.addEventListener('click', () => {
              (console.log('Selected building', e), this.selectBuilding(e));
            }),
            i.appendChild(t));
        }),
        document.body.appendChild(i),
        setTimeout(() => {
          this.selectBuilding(r[0]!);
        }, 50));
    }
    static destroy() {
      (this.renderer.destroy(),
        this.uiAnimationLoop.destroy(),
        this.listEl.remove(),
        this.controlsElement && (this.controlsElement.remove(), (this.controlsElement = void 0)),
        this.disposables.dispose());
    }
}
