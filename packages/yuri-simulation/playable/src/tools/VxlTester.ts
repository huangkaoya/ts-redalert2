import { Palette } from '../data/Palette';
import { VxlFile } from '../data/VxlFile';
import { Renderer } from '../engine/gfx/Renderer';
import { WorldScene } from '../engine/renderable/WorldScene';
import { VxlNonBatchedBuilder } from '../engine/renderable/builder/VxlNonBatchedBuilder';
import { UiAnimationLoop } from '../engine/UiAnimationLoop';
import { PointerEvents } from '../gui/PointerEvents';
import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { CameraZoomControls } from './CameraZoomControls';
import { BoxedVar } from '../util/BoxedVar';
import { VxlGeometryPool } from '../engine/renderable/builder/vxlGeometry/VxlGeometryPool';
import { VxlGeometryCache } from '../engine/gfx/geometry/VxlGeometryCache';
import { ShadowQuality } from '../engine/renderable/entity/unit/ShadowQuality';
import { CanvasMetrics } from '../gui/CanvasMetrics';
import { DataStream } from '../data/DataStream';
import { MixFile } from '../data/MixFile';
import { ResourceType } from '../engine/resourceConfigs';
import type { CdnResourceLoader } from '../engine/gameRes/CdnResourceLoader';
import type { VirtualFileSystem } from '../data/vfs/VirtualFileSystem';
import { asTesterFacade } from './TesterBridge';

interface VxlTesterObject extends ThreeObject3DLike {
  add(object: ThreeObject3DLike): void;
}

const vxlFiles = [
  '1tnk.vxl',
  '1tnkbarl.vxl',
  '1tnktur.vxl',
  '2tnk.vxl',
  '2tnkbarl.vxl',
  '2tnktur.vxl',
  '3tnk.vxl',
  '3tnkbarl.vxl',
  '3tnktur.vxl',
  '4tnk.vxl',
  '4tnkbarl.vxl',
  '4tnktur.vxl',
  'aegis.vxl',
  'apache.vxl',
  'apc.vxl',
  'apcw.vxl',
  'art2.vxl',
  'art2barl.vxl',
  'art2tur.vxl',
  'arty.vxl',
  'artybarl.vxl',
  'asw.vxl',
  'axle.vxl',
  'bana.vxl',
  'beag.vxl',
  'bggy.vxl',
  'bike.vxl',
  'bus.vxl',
  'car.vxl',
  'cargocar.vxl',
  'carrier.vxl',
  'cdest.vxl',
  'cdestwo.vxl',
  'cmin.vxl',
  'cmon.vxl',
  'cona.vxl',
  'cop.vxl',
  'cplane.vxl',
  'cruise.vxl',
  'dest.vxl',
  'destwo.vxl',
  'dmisl.vxl',
  'dpod.vxl',
  'dred.vxl',
  'dredwo.vxl',
  'dshp.vxl',
  'euroc.vxl',
  'falc.vxl',
  'flak.vxl',
  'flaktur.vxl',
  'flata.vxl',
  'fortress.vxl',
  'ftnk.vxl',
  'fv.vxl',
  'fvtur.vxl',
  'fvtur1.vxl',
  'fvtur10.vxl',
  'fvtur11.vxl',
  'fvtur12.vxl',
  'fvtur13.vxl',
  'fvtur14.vxl',
  'fvtur2.vxl',
  'fvtur3.vxl',
  'fvtur4.vxl',
  'fvtur5.vxl',
  'fvtur6.vxl',
  'fvtur7.vxl',
  'fvtur8.vxl',
  'fvtur9.vxl',
  'gastank.vxl',
  'gtgcanbarl.vxl',
  'gtgcantur.vxl',
  'gtnk.vxl',
  'gtnkbarl.vxl',
  'gtnktur.vxl',
  'harv.vxl',
  'harvtur.vxl',
  'heli.vxl',
  'hind.vxl',
  'hmec.vxl',
  'hornet.vxl',
  'horv.vxl',
  'htk.vxl',
  'htkbarl.vxl',
  'htktur.vxl',
  'htnk.vxl',
  'htnkbarl.vxl',
  'htnktur.vxl',
  'hvr.vxl',
  'hvrtur.vxl',
  'hwtz.vxl',
  'hyd.vxl',
  'icbm.vxl',
  'jeep.vxl',
  'jeeptur.vxl',
  'laser.vxl',
  'lcrf.vxl',
  'limo.vxl',
  'lpst.vxl',
  'ltnk.vxl',
  'ltnkbarl.vxl',
  'ltnktur.vxl',
  'm113.vxl',
  'm113tur.vxl',
  'mcv.vxl',
  'misl.vxl',
  'mislchem.vxl',
  'mislmlti.vxl',
  'mislorca.vxl',
  'mislsam.vxl',
  'mlrs.vxl',
  'mlrstur.vxl',
  'mmchbarl.vxl',
  'mnly.vxl',
  'monocar.vxl',
  'monoeng.vxl',
  'mrj.vxl',
  'mrjtur.vxl',
  'mtnk.vxl',
  'mtnkbarl.vxl',
  'mtnktur.vxl',
  'mtrb.vxl',
  'mtrs.vxl',
  'mtrt.vxl',
  'orca.vxl',
  'orcab.vxl',
  'orcatran.vxl',
  'outp.vxl',
  'pdplane.vxl',
  'phal.vxl',
  'pick.vxl',
  'piece.vxl',
  'probe.vxl',
  'propa.vxl',
  'ptruck.vxl',
  'pulscan.vxl',
  'repair.vxl',
  'rtnk.vxl',
  'rtnkbarl.vxl',
  'rtnktur.vxl',
  'sam.vxl',
  'sapc.vxl',
  'scrin.vxl',
  'shad.vxl',
  'smcv.vxl',
  'sonic.vxl',
  'sonictur.vxl',
  'sref.vxl',
  'sreftur.vxl',
  'sreftur1.vxl',
  'sreftur2.vxl',
  'sreftur3.vxl',
  'stang.vxl',
  'stnk.vxl',
  'sub.vxl',
  'subt.vxl',
  'subtank.vxl',
  'suvb.vxl',
  'suvw.vxl',
  'taxi.vxl',
  'tire.vxl',
  'tnkd.vxl',
  'tractor.vxl',
  'tran.vxl',
  'trnsport.vxl',
  'trs.vxl',
  'truck2.vxl',
  'trucka.vxl',
  'truckb.vxl',
  'truk.vxl',
  'ttnk.vxl',
  'ttnktur.vxl',
  'tug.vxl',
  'utnk.vxl',
  'v3.vxl',
  'v3rocket.vxl',
  'v3wo.vxl',
  'vlad.vxl',
  'vladwo.vxl',
  'weed.vxl',
  'wini.vxl',
  'wrmn.vxl',
  'zbomb.vxl',
  'zep.vxl',
];

class n {
  private readonly builder: VxlNonBatchedBuilder;
  private readonly wrapper: VxlTesterObject;

  constructor(file: VxlFile, hvaFile: undefined, palette: Palette, geometryPool: InstanceType<typeof VxlGeometryPool>, camera: { rotation: { y: number } }) {
    this.builder = new VxlNonBatchedBuilder(file, hvaFile, palette, geometryPool, camera);
    this.wrapper = new THREE.Object3D() as VxlTesterObject;
  }

  get3DObject(): VxlTesterObject { return this.wrapper; }
  create3DObject(): void { this.wrapper.add(asTesterFacade<ThreeObject3DLike>(this.builder.build())); }
  update(): void { this.wrapper.rotation.y -= 0.01; }
  dispose(): void { this.builder.dispose(); }
}

let __export_VxlTester: typeof o;
class o {
  static readonly disposables = new CompositeDisposable();
  static renderer: InstanceType<typeof Renderer>;
  static uiAnimationLoop: InstanceType<typeof UiAnimationLoop>;
  static worldScene: InstanceType<typeof WorldScene>;
  static vfs: VirtualFileSystem;
  static cdnResourceLoader: CdnResourceLoader | undefined;
  static vxlGeometryPool: InstanceType<typeof VxlGeometryPool>;
  static palette: Palette;
  static currentVxl: n | undefined;
  static listEl: HTMLDivElement;
  static diagnosticsEl: HTMLPreElement | undefined;

  static async main(vfs: VirtualFileSystem, _unused: unknown, cdnResourceLoader: CdnResourceLoader | undefined): Promise<void> {
    const renderer = this.renderer = new Renderer(800, 600);
    renderer.init(document.body);
    renderer.initStats(document.body);
    this.vfs = vfs;
    this.cdnResourceLoader = cdnResourceLoader;
    this.vxlGeometryPool = new VxlGeometryPool(new VxlGeometryCache());
    this.palette = new Palette(vfs.openFile('unittem.pal'));
    this.buildDiagnosticsPanel();
    await this.ensureVxlArchiveForDebug('zep.vxl');
    const worldScene = this.worldScene = WorldScene.factory(
      { x: 0, y: 0, width: 800, height: 600 },
      new BoxedVar(true),
      new BoxedVar<ShadowQuality>(ShadowQuality.High),
    );
    this.disposables.add(worldScene);
    worldScene.scene.background = new THREE.Color(14737632);
    worldScene.camera.far += 1000;
    worldScene.camera.updateProjectionMatrix();
    const canvasMetrics = new CanvasMetrics(renderer.getCanvas(), window, renderer);
    canvasMetrics.init();
    this.disposables.add(canvasMetrics);
    const pointerEvents = new PointerEvents(
      asTesterFacade(renderer),
      { x: 0, y: 0 },
      document,
      canvasMetrics,
    );
    const cameraZoomControls = new CameraZoomControls(pointerEvents, worldScene.cameraZoom);
    this.disposables.add(cameraZoomControls, pointerEvents);
    cameraZoomControls.init();
    this.createFloor();
    this.buildBrowser();
    renderer.addScene(worldScene);
    const animationLoop = this.uiAnimationLoop = new UiAnimationLoop(renderer);
    animationLoop.start();
  }

  static buildDiagnosticsPanel(): void {
    const diagnosticsEl = this.diagnosticsEl = document.createElement('pre');
    diagnosticsEl.style.position = 'absolute';
    diagnosticsEl.style.left = '8px';
    diagnosticsEl.style.top = '8px';
    diagnosticsEl.style.margin = '0';
    diagnosticsEl.style.maxWidth = '560px';
    diagnosticsEl.style.maxHeight = '220px';
    diagnosticsEl.style.overflow = 'auto';
    diagnosticsEl.style.padding = '8px';
    diagnosticsEl.style.background = 'rgba(0, 0, 0, 0.72)';
    diagnosticsEl.style.color = '#d7f7ff';
    diagnosticsEl.style.font = '12px monospace';
    diagnosticsEl.style.zIndex = '1000';
    document.body.appendChild(diagnosticsEl);
    this.logVfsState('init');
  }

  static logVfsState(label: string, extra?: unknown): void {
    const archives = this.vfs?.listArchives?.() ?? [];
    const state = {
      label,
      hasCdnResourceLoader: !!this.cdnResourceLoader,
      archiveCount: archives.length,
      hasVxlArchive: !!this.vfs?.hasArchive?.('vxl.mix'),
      hasZepVxl: !!this.vfs?.fileExists?.('zep.vxl'),
      archives,
      extra,
    };
    console.info('[vxltest]', state);
    if (this.diagnosticsEl)
      this.diagnosticsEl.textContent = '[vxltest] ' + label + '\n' + JSON.stringify({
        hasCdnResourceLoader: state.hasCdnResourceLoader,
        archiveCount: state.archiveCount,
        hasVxlArchive: state.hasVxlArchive,
        hasZepVxl: state.hasZepVxl,
        extra: state.extra,
        archives: state.archives,
      }, null, 2);
  }

  static async ensureVxlArchiveForDebug(target: string): Promise<void> {
    if (this.vfs.fileExists(target)) return void this.logVfsState('target already available', { target });
    if (!this.cdnResourceLoader) return void this.logVfsState('no cdn loader for target', { target });
    this.logVfsState('loading vxl archive from cdn', { target });
    try {
      const resources = await this.cdnResourceLoader.loadResources([ResourceType.Vxl], undefined, (progress) => {
        this.logVfsState('downloading vxl archive', { progress });
      });
      const bytes = resources.pop(ResourceType.Vxl);
      const archiveName = this.cdnResourceLoader.getResourceFileName(ResourceType.Vxl);
      this.vfs.addArchive(new MixFile(new DataStream(bytes)), archiveName!);
      this.logVfsState('vxl archive mounted from cdn', { target, archiveName, bytes: bytes.byteLength });
    } catch (error) {
      console.error('[vxltest] Failed loading vxl archive for debug', error);
      this.logVfsState('failed loading vxl archive', { target, error: error instanceof Error ? error.message : String(error) });
    }
  }

  static createFloor(): void {
    const geometry = new THREE.PlaneGeometry(10000, 10000);
    const material = new THREE.ShadowMaterial();
    material.opacity = 0.5;
    const floor = new THREE.Mesh(geometry, material);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -100;
    floor.receiveShadow = true;
    this.worldScene.scene.add(floor);
  }

  static async selectVxl(fileName: string): Promise<void> {
    if (o.currentVxl) {
      o.worldScene.remove(o.currentVxl);
      o.currentVxl.dispose();
    }
    this.logVfsState('select vxl', { target: fileName });
    const file = this.vfs.openFile(fileName);
    const start = new Date().getTime();
    const vxl = new VxlFile(file);
    const end = new Date().getTime();
    console.log('Parsing took ' + (end - start) + 'ms');
    const renderable = this.currentVxl = new n(vxl, undefined, this.palette, this.vxlGeometryPool, o.worldScene.camera);
    o.worldScene.add(renderable);
  }

  static buildBrowser(): void {
    const listEl = this.listEl = document.createElement('div');
    listEl.style.position = 'absolute';
    listEl.style.right = '0';
    listEl.style.top = '0';
    listEl.style.height = '600px';
    listEl.style.width = '200px';
    listEl.style.overflowY = 'auto';
    listEl.appendChild(document.createTextNode('Vxl files:'));
    vxlFiles.forEach((fileName) => {
      const link = document.createElement('a');
      link.style.display = 'block';
      link.textContent = fileName;
      link.setAttribute('href', 'javascript:;');
      link.addEventListener('click', () => {
        console.log('Selected vxl', fileName);
        o.selectVxl(fileName);
      });
      listEl.appendChild(link);
    });
    document.body.appendChild(listEl);
    setTimeout(() => { o.selectVxl('zep.vxl'); }, 50);
  }

  static destroy(): void {
    this.renderer.destroy();
    this.uiAnimationLoop.destroy();
    this.listEl.remove();
    this.diagnosticsEl?.remove();
    this.disposables.dispose();
  }
}

__export_VxlTester = o;
export { __export_VxlTester as VxlTester };
