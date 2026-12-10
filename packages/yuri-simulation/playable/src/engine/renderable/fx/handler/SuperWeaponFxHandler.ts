import { Coords } from '../../../../game/Coords';
import { EventType } from '../../../../game/event/EventType';
import { PsychicDominatorPhase, type PsychicDominatorPhaseEvent } from '../../../../game/event/PsychicDominatorPhaseEvent';
import { GameSpeed } from '../../../../game/GameSpeed';
import { SuperWeaponType } from '../../../../game/type/SuperWeaponType';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { getRandomInt } from '../../../../util/math';
import { LightningStormFx } from '../../../gfx/lighting/LightningStormFx';
import { PsychicDominatorLightingFx } from '../../../gfx/lighting/PsychicDominatorLightingFx';
import type { CloudAnimation } from '../../../gfx/lighting/LightningStormFx';
import type { MapLighting } from '../../../../data/map/MapLighting';
import type { TransientAnim } from '../../entity/TransientAnimTypes';
import type { FxRenderableManager } from './FxHandlerTypes';

interface SuperWeaponTile { rx: number; ry: number; z: number; }
interface SuperWeaponEventBus {
  subscribe(type: EventType.LightningStormCloud, listener: (event: { position: ThreeVector3Like }) => void): () => void;
  subscribe(type: EventType.LightningStormManifest, listener: () => void): () => void;
  subscribe(type: EventType.PsychicDominatorPhase, listener: (event: PsychicDominatorPhaseEvent) => void): () => void;
  subscribe(type: EventType.SuperWeaponActivate, listener: (event: { target: SuperWeaponType; atTile: SuperWeaponTile; atTile2: SuperWeaponTile }) => void): () => void;
}
interface SuperWeaponAudioVisual {
  weatherConClouds: string[];
  ironCurtainInvokeAnim: string;
  forceShieldInvokeAnim?: string;
  ambientChangeStep?: number;
  chronoBlast: string;
  chronoBlastDest: string;
  chronoPlacement: string;
}
interface SuperWeaponGame {
  currentTick: number;
  events: SuperWeaponEventBus;
  rules: { audioVisual: SuperWeaponAudioVisual; general: {
    lightningStorm: { duration: number };
    ionBlast?: string;
    dominatorFirstAnim?: string;
    dominatorSecondAnim?: string;
  } };
  map: {
    getIonLighting(): MapLighting;
    getDominatorLighting(): MapLighting;
    getDominatorAmbientChangeRate(): number;
    tileOccupation: { getBridgeOnTile(tile: SuperWeaponTile): { tileElevation: number } | undefined };
  };
}
type SuperWeaponAnim = TransientAnim & CloudAnimation;
interface SuperWeaponLightingDirector { addEffect(effect: InstanceType<typeof LightningStormFx> | PsychicDominatorLightingFx): void; }

function tileCenterWorld(tile: SuperWeaponTile): ReturnType<typeof Coords.tile3dToWorld> {
  return Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z);
}

let __export_SuperWeaponFxHandler: typeof SuperWeaponFxHandler;
class SuperWeaponFxHandler {
  game: SuperWeaponGame;
  renderableManager: FxRenderableManager;
  lightingDirector: SuperWeaponLightingDirector;
  disposables: CompositeDisposable;
  lightingFx: InstanceType<typeof LightningStormFx> | undefined;
  private dominatorLighting: PsychicDominatorLightingFx | undefined;
  chronoSphereAnim: TransientAnim | undefined;

  constructor(
    game: SuperWeaponGame,
    renderableManager: FxRenderableManager,
    lightingDirector: SuperWeaponLightingDirector,
    private readonly playDominatorRipple?: (position: ThreeVector3Like) => void,
  ) {
    ((this.game = game), (this.renderableManager = renderableManager), (this.lightingDirector = lightingDirector), (this.disposables = new CompositeDisposable()));
  }

  init(): void {
    this.disposables.add(
      this.game.events.subscribe(EventType.LightningStormCloud, (event) => {
        const cloudNames = this.game.rules.audioVisual.weatherConClouds;
        const cloud = this.renderableManager.createTransientAnim(cloudNames[getRandomInt(0, cloudNames.length - 1)], (anim) => anim.setPosition(event.position));
        this.lightingFx?.waitForCloudAnim(cloud);
      }),
      this.game.events.subscribe(EventType.LightningStormManifest, () => {
        const lightingFx = (this.lightingFx = new LightningStormFx(this.game.rules.general.lightningStorm.duration / GameSpeed.BASE_TICKS_PER_SECOND, this.game.map.getIonLighting()));
        this.lightingDirector.addEffect(lightingFx);
      }),
      this.game.events.subscribe(EventType.PsychicDominatorPhase, ({ phase, tile }) => {
        if (phase === PsychicDominatorPhase.Start) {
          const name = this.game.rules.general.dominatorFirstAnim;
          if (name) {
            const position = tileCenterWorld(tile);
            position.y += Coords.tileHeightToWorld(750 / 104);
            this.renderableManager.createTransientAnim(name, (anim) => anim.setPosition(position), true);
          }
          const map = this.game.map;
          this.dominatorLighting = new PsychicDominatorLightingFx(
            () => this.game.currentTick,
            this.game.currentTick,
            map.getDominatorLighting(),
            map.getDominatorAmbientChangeRate(),
            Math.trunc((this.game.rules.audioVisual.ambientChangeStep ?? 0.2) * 100) / 100,
          );
          this.lightingDirector.addEffect(this.dominatorLighting);
          return;
        }
        if (phase === PsychicDominatorPhase.Fade) {
          this.dominatorLighting?.fadeAt(this.game.currentTick);
          return;
        }
        const position = tileCenterWorld(tile);
        const name = this.game.rules.general.dominatorSecondAnim;
        if (name) this.renderableManager.createTransientAnim(name, (anim) => anim.setPosition(position), true);
        this.playDominatorRipple?.(position);
      }),
      this.game.events.subscribe(EventType.SuperWeaponActivate, (event) => {
        const target = event.target;
        const av = this.game.rules.audioVisual;
        if (target === SuperWeaponType.IronCurtain)
          this.renderableManager.createTransientAnim(av.ironCurtainInvokeAnim, (anim) => {
            anim.setPosition(tileCenterWorld(event.atTile));
          });
        else if (target === SuperWeaponType.ForceShield) {
          const name = av.forceShieldInvokeAnim;
          if (name) {
            const { rx, ry, z } = event.atTile;
            const deck = this.game.map.tileOccupation.getBridgeOnTile(event.atTile)?.tileElevation ?? 0;
            const position = Coords.tile3dToWorld(rx + 0.5, ry + 0.5, z + deck + 5 / 104);
            this.renderableManager.createTransientAnim(name, (anim) => {
              anim.setPosition(position);
            }, true);
          }
        } else if (target === SuperWeaponType.GeneticConverter) {
          const name = this.game.rules.general.ionBlast;
          if (name) {
            const { rx, ry, z } = event.atTile;
            const deck = this.game.map.tileOccupation.getBridgeOnTile(event.atTile)?.tileElevation ?? 0;
            const position = Coords.tile3dToWorld(rx + 0.5, ry + 0.5, z + deck + 5 / 104);
            this.renderableManager.createTransientAnim(name, (anim) => anim.setPosition(position), true);
          }
        } else if (target === SuperWeaponType.ChronoSphere) {
          this.disposeChronoSphereAnim();
          const sourceBridgeElevation = this.game.map.tileOccupation.getBridgeOnTile(event.atTile)?.tileElevation ?? 0;
          const sourcePosition = Coords.tile3dToWorld(event.atTile.rx + 0.5, event.atTile.ry + 0.5, event.atTile.z + sourceBridgeElevation);
          const destinationBridgeElevation = this.game.map.tileOccupation.getBridgeOnTile(event.atTile2)?.tileElevation ?? 0;
          const destinationPosition = Coords.tile3dToWorld(event.atTile2.rx + 0.5, event.atTile2.ry + 0.5, event.atTile2.z + destinationBridgeElevation);
          (this.renderableManager.createTransientAnim(av.chronoBlast, (anim) => anim.setPosition(sourcePosition)),
            this.renderableManager.createTransientAnim(av.chronoBlastDest, (anim) => anim.setPosition(destinationPosition)));
        }
      }),
    );
  }

  createChronoSphereAnim(tile: SuperWeaponTile): void {
    this.chronoSphereAnim = this.renderableManager.createAnim(this.game.rules.audioVisual.chronoPlacement, (anim) => {
      const bridgeElevation = this.game.map.tileOccupation.getBridgeOnTile(tile)?.tileElevation ?? 0;
      anim.setPosition(Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z + bridgeElevation));
    });
  }

  disposeChronoSphereAnim(): void {
    const anim = this.chronoSphereAnim;
    anim && (this.renderableManager.getRenderableContainer()?.remove(anim), anim.dispose());
  }

  dispose(): void {
    this.dominatorLighting = undefined;
    ((this.lightingFx = undefined), this.disposeChronoSphereAnim(), this.disposables.dispose());
  }
}
__export_SuperWeaponFxHandler = SuperWeaponFxHandler;
export { __export_SuperWeaponFxHandler as SuperWeaponFxHandler };
