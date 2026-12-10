import { ChannelType } from "../../../../engine/sound/ChannelType";
import type { EvaSpecs } from "../../../../engine/sound/EvaSpecs";
import type { Sound } from "../../../../engine/sound/Sound";
import type { SoundPlaybackHandle } from "../../../../engine/sound/SoundPlaybackHandle";
import type { SoundSpecLike } from "../../../../engine/sound/SoundSpec";
import { SoundControl } from "../../../../engine/sound/SoundSpecs";
import { SoundKey } from "../../../../engine/sound/SoundKey";
import type { RaceSession } from "../../../../game/race/RaceSession";
import { raceCore, type RaceEffectEvent, type RaceInputState } from "../../../../game/race/RaceCore";
const { EMPTY_RACE_INPUT } = raceCore;

export interface RaceVoiceRules {
  voiceSelect?: string; voiceMove?: string; voiceAttack?: string; moveSound?: string;
}
export function raceVoiceRules(vehicleName: string, rules: RaceVoiceRules): RaceVoiceRules {
  return { voiceSelect: rules.voiceSelect, voiceMove: rules.voiceMove, voiceAttack: rules.voiceAttack,
    // Werhd's HTK entry appends "Engineer" to the real sound ID. Correct that known source typo.
    moveSound: vehicleName === "HTK" && rules.moveSound === "FlakTrackMoveStartEngineer"
      ? "FlakTrackMoveStart" : rules.moveSound };
}
type Voice = { key: string; sound: string; eva: boolean };

/** Presentation only: mounted unit voices, weapon reports and native EVA WAVs. */
export class RaceAudio {
  private readonly specs = new Map<string | SoundKey, SoundSpecLike>();
  private readonly engines = new Map<string, SoundPlaybackHandle>();
  private effects: SoundPlaybackHandle[] = [];
  private voice: SoundPlaybackHandle | undefined;
  private readonly voices: Voice[] = [];
  private readonly lastVoice = new Map<string, number>();
  private lastEvent = 0;
  private input = { ...EMPTY_RACE_INPUT };
  private drifting = false;
  private tick = 0;
  private started = false;
  private paused = false;
  private disposed = false;
  constructor(
    private readonly sound: InstanceType<typeof Sound>,
    private readonly eva: InstanceType<typeof EvaSpecs>,
    private readonly rules: ReadonlyMap<string, RaceVoiceRules>,
    private readonly playerName: string,
    private readonly nuclearLaunchSound: string | undefined,
  ) {}

  private spec(name: string | SoundKey): SoundSpecLike {
    let spec = this.specs.get(name);
    if (!spec) {
      spec = this.sound.getSoundSpec(name);
      if (!spec?.sounds.length) throw new Error(`Race sound is missing: ${name}`);
      this.specs.set(name, spec);
    }
    return spec;
  }
  private queue(key: string, sound: string | undefined, eva = false): void {
    if (!sound) throw new Error(`Race voice is not configured for ${key}`);
    if (this.tick - (this.lastVoice.get(key) ?? -100) < 18) return;
    this.lastVoice.set(key, this.tick);
    // Coalesce repeated commands while the crew is still speaking.
    const old = this.voices.findIndex(voice => voice.key === key);
    if (old >= 0) this.voices.splice(old, 1);
    this.voices.push({ key, sound, eva });
    if (this.voices.length > 3) this.voices.shift();
  }
  command(input: RaceInputState): void {
    if (this.paused || this.disposed) return;
    const rules = this.rules.get(this.playerName)!;
    if (input.throttle > 0 && !this.input.throttle) this.queue("accelerate", rules.voiceMove);
    if (input.brake > 0 && !this.input.brake) this.queue("brake", rules.voiceMove);
    if (input.steer && !this.input.steer && !input.brake) this.queue("turn", rules.voiceMove);
    if (input.fire && !this.input.fire) this.queue("attack", rules.voiceAttack);
    if (input.targetIndex !== this.input.targetIndex) this.queue("target", rules.voiceAttack);
    if (input.itemSlot !== this.input.itemSlot) this.queue("slot", rules.voiceSelect);
    this.input = { ...input };
  }
  update(session: RaceSession, paused: boolean): void {
    if (this.disposed) return;
    this.tick = session.tick;
    const local = session.getCar(this.playerName);
    if (!local) return;
    this.paused = paused || session.finished;
    if (this.paused) {
      this.stopPlayback();
      this.lastEvent = session.combat.nextId - 1;
      this.input = { ...EMPTY_RACE_INPUT };
      return;
    }
    const rules = this.rules.get(this.playerName)!;
    if (!this.started) { this.started = true; this.queue("select", rules.voiceSelect); }
    if (local.drifting && !this.drifting) this.queue("drift", rules.voiceMove);
    this.drifting = local.drifting;
    for (const car of session.cars) {
      const speed = Math.hypot(car.velX, car.velY), distance = Math.hypot(car.x - local.x, car.y - local.y) / 256;
      const moving = speed > 2 && !car.respawnTicks && car.health > 0 && car.finishedTick === undefined && !session.countdown && distance < 28;
      let engine = this.engines.get(car.playerName);
      if (!moving) { engine?.stop(); this.engines.delete(car.playerName); continue; }
      const name = this.rules.get(car.playerName)?.moveSound;
      if (!name) throw new Error(`Race MoveSound is missing for ${car.vehicleName}`);
      const native = this.spec(name), volume = native.volume / 100 * (0.3 + Math.min(1, speed / car.maxSpeed) * 0.7) / (1 + distance * 0.16);
      const pan = Math.max(-0.8, Math.min(0.8, ((car.y - local.y) * Math.cos(local.facing * Math.PI / 180) - (car.x - local.x) * Math.sin(local.facing * Math.PI / 180)) / 4096));
      if (!engine?.isPlaying()) {
        // The race sustains the native engine recording without MoveStart's random pre-delay.
        const continuous = { ...native, delay: undefined, control: new Set([SoundControl.Loop]) };
        engine = this.sound.playWithOptions(continuous, ChannelType.Effect, volume, pan, 0, Infinity);
        if (engine) this.engines.set(car.playerName, engine);
      } else { engine.setVolume(volume); engine.setPan(pan); }
    }
    this.effects = this.effects.filter(handle => handle.isPlaying());
    for (const event of session.combat.events) if (event.id > this.lastEvent) {
      this.lastEvent = event.id;
      if (this.tick - event.tick > 4) continue;
      if (event.type === "shot" && event.detail === "leaderStrike") {
        // Same global EVA and DigSound as SoundHandler.handleSuperWeaponActivate;
        // the takeoff sound comes from the mounted NukeTakeOff animation's StartSound.
        if (!this.nuclearLaunchSound) throw new Error("Race nuclear takeoff StartSound is missing");
        for (const key of [SoundKey.DigSound, this.nuclearLaunchSound]) {
          const spec = this.spec(key);
          const handle = this.sound.playWithOptions(spec, ChannelType.Effect, spec.volume / 100, 0, spec.limit, 0);
          if (handle) this.effects.push(handle);
        }
        if (this.tick - (this.lastVoice.get("nuclear-launch") ?? -100) >= 18) {
          this.voice?.stop(); this.voice = undefined; this.voices.length = 0;
          this.queue("nuclear-launch", "EVA_NuclearMissileLaunched", true);
        }
        continue;
      }
      const x = event.type === "impact" ? event.tx : event.x, y = event.type === "impact" ? event.ty : event.y;
      const distance = Math.hypot(x - local.x, y - local.y) / 256;
      const key = event.sound || (event.type === "impact"
        ? event.kind === "blast" ? "ExplosionApocalypse" : event.kind === "shell" || event.kind === "missile" ? "Explosion14" : "IronCurtainDeflect"
        : event.type === "pickup" || event.type === "kill" ? "CrateMoney"
        : event.type === "reset" || event.type === "respawn" ? "ChronosphereMove"
        : event.type === "checkpoint" ? "PlanningModeAdd"
        : event.type === "wreck" ? "ExplosionApocalypse"
        : event.type === "repair" ? "BuildingRepaired"
        : event.type === "skill" && event.kind === "blast" ? "ExplosionApocalypse" : "");
      if (key && distance < 36) {
        const spec = this.spec(key), pan = Math.max(-0.8, Math.min(0.8, ((y - local.y) * Math.cos(local.facing * Math.PI / 180) - (x - local.x) * Math.sin(local.facing * Math.PI / 180)) / 4096));
        const handle = this.sound.playWithOptions(spec, ChannelType.Effect, spec.volume / 100 / (1 + distance * 0.12), pan, spec.limit, 0);
        if (handle) this.effects.push(handle);
      }
      if (event.owner === this.playerName) this.eventVoice(event, rules);
    }
    if (!this.voice?.isPlaying() && this.voices.length) {
      const next = this.voices.shift()!;
      if (next.eva) {
        const eva = this.eva.getSpec(next.sound);
        if (!eva) throw new Error(`Race EVA is missing: ${next.sound}`);
        const wav = this.sound.getWavFile(eva.sound);
        if (!wav) throw new Error(`Race EVA recording is missing: ${eva.sound}`);
        this.voice = this.sound.audioSystem.playWavFile(wav, ChannelType.Voice);
      } else {
        const spec = this.spec(next.sound);
        this.voice = this.sound.playWithOptions(spec, ChannelType.Voice, spec.volume / 100, 0, 1, 0);
      }
    }
  }
  private eventVoice(event: RaceEffectEvent, rules: RaceVoiceRules): void {
    if (event.type === "shot" || event.type === "impact" || event.type === "kill" || event.type === "item" && ["homingRocket", "guidedRocket", "deathDrone"].includes(event.detail)) return;
    const eva = event.type === "pickup" ? "EVA_UnitUpgraded"
      : event.type === "wreck" ? "EVA_UnitLost"
      : event.type === "respawn" ? "EVA_UnitReady"
      : event.type === "repair" ? "EVA_Repairing"
      : event.type === "reset" ? "EVA_ChronosphereActivated"
      : event.type === "checkpoint" ? "EVA_NewRallyPointEstablished"
      : event.type === "item" && event.detail === "repair" ? "EVA_UnitRepaired"
      : event.type === "item" && event.detail === "nitro" ? "EVA_UnitSpeedUpgraded"
      : event.type === "item" && event.detail === "ironCurtain" ? "EVA_IronCurtainActivated"
      : event.type === "skill" && event.detail === "chronoDash" ? "EVA_ChronosphereActivated"
      : event.type === "skill" && ["armorPierce", "guerrillaNitro"].includes(event.detail) ? "EVA_UnitSpeedUpgraded" : undefined;
    const crew = event.type === "skill" && event.detail === "mirageCloak" ? rules.voiceMove : rules.voiceAttack;
    this.queue(event.type + event.detail, eva ?? crew, !!eva);
  }
  private stopPlayback(): void {
    for (const engine of this.engines.values()) engine.stop();
    for (const effect of this.effects) effect.stop();
    this.engines.clear(); this.effects = [];
    this.voice?.stop(); this.voice = undefined; this.voices.length = 0;
  }
  dispose(): void { this.stopPlayback(); this.disposed = true; }
}
