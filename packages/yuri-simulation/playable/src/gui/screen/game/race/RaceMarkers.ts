import { raceVehicleLabel } from "../../../../game/race/RaceCatalog";
import type { RaceSession } from "../../../../game/race/RaceSession";
import type { RaceTrackDefinition } from "../../../../game/race/RaceTrack";
import { raceCore } from "../../../../game/race/RaceCore";
const { heightAtTrack } = raceCore;
import { RACE_DRONE_HEALTH } from "../../../../game/race/RaceBalance";

export interface RaceMarkerProjection { projectMarker(x: number, y: number, z: number): { x: number; y: number; behind: boolean }; }
export function raceWaypointPlacement(p: { x: number; y: number; behind: boolean }, width: number, height: number): { x: number; y: number; angle: number; offscreen: boolean } {
  let dx = (p.behind ? -p.x : p.x) * width / 2, dy = (p.behind ? p.y : -p.y) * height / 2;
  // A point on the camera plane has no finite perspective projection; show the vertical direction.
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) { dx = 0; dy = p.behind ? height : -height; }
  if (p.behind && Math.abs(dx) < 1) dy = Math.max(Math.abs(dy), height);
  const availableX = Math.max(30, width / 2 - 90), availableY = Math.max(30, height / 2 - 135);
  const edgeScale = Math.min(availableX / Math.max(0.001, Math.abs(dx)), availableY / Math.max(0.001, Math.abs(dy)));
  const scale = p.behind ? edgeScale : Math.min(1, edgeScale);
  return { x: width / 2 + dx * scale, y: height / 2 + dy * scale,
    angle: Math.atan2(dy, dx) * 180 / Math.PI + 90, offscreen: p.behind || edgeScale < 1 };
}

/** Object anchors are rendered above the 3D canvas; no fog/far-plane clipping. */
export class RaceMarkers {
  readonly element = document.createElement("div");
  private readonly waypoint = document.createElement("div");
  private readonly arrow = document.createElement("i");
  private readonly droneLabels = new Map<number, HTMLButtonElement>();
  private readonly labels = new Map<string, HTMLButtonElement>();
  constructor(private readonly view: RaceMarkerProjection, private readonly names: ReadonlyMap<string, string>, private readonly strings: { get(key: string): string }, private readonly select: (index: number) => void) {
    this.element.className = "race-object-markers";
    this.waypoint.className = "race-waypoint-marker";
    this.arrow.textContent = "▲";
    this.waypoint.append(this.arrow, document.createElement("span"));
    this.element.append(this.waypoint);
  }
  update(session: RaceSession, track: RaceTrackDefinition, playerName: string, width: number, height: number): void {
    const player = session.getCar(playerName);
    if (!player) return;
    for (let index = 0; index < session.cars.length; index++) {
      const car = session.cars[index];
      let label = this.labels.get(car.playerName);
      if (!label) {
        label = document.createElement("button"); label.type = "button"; label.className = "race-player-marker";
        label.dataset.player = car.playerName;
        const name = document.createElement("span"), status = document.createElement("strong"), bar = document.createElement("span");
        name.className = "race-player-name"; status.className = "race-player-status"; bar.className = "race-health-bar";
        bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", "载具耐久");
        bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", String(car.maxHealth));
        bar.append(document.createElement("i")); label.append(name, status, bar);
        label.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); this.select(index); });
        this.labels.set(car.playerName, label); this.element.append(label);
      }
      const p = this.view.projectMarker(car.x / 256, car.z / 256 + 1.35, car.y / 256);
      const hostile = session.isHostile(playerName, car.playerName), target = index === player.targetIndex;
      label.hidden = !!car.retiredReason || p.behind || Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || car.respawnTicks > 0 || (hostile && car.cloakTicks > 0);
      label.classList.toggle("race-target-marker", target);
      label.classList.toggle("race-friendly-marker", !hostile);
      label.disabled = !hostile;
      label.querySelector(".race-player-name")!.textContent = `${target ? "⊕ " : ""}${this.names.get(car.playerName) ?? car.playerName} · ${raceVehicleLabel(car.vehicleName, this.strings)}${target ? " · 攻击目标" : ""}`;
      const incoming = session.combat.projectiles.find(shot => shot.target === index && shot.leaderStrike);
      const status = label.querySelector<HTMLElement>(".race-player-status")!;
      status.textContent = `${session.combat.infested(car) ? "【蜘蛛寄生 · 进维修厂清除】" : ""}${car.shieldTicks > 0 ? "【无敌】" : ""}${incoming ? ` ⚠ 追踪弹 ${Math.ceil(incoming.ticks / 15)}秒` : ""}`;
      status.hidden = !status.textContent;
      label.classList.toggle("race-invulnerable-marker", car.shieldTicks > 0);
      label.classList.toggle("race-incoming-marker", !!incoming);
      const bar = label.querySelector<HTMLElement>(".race-health-bar")!;
      const health = Math.max(0, Math.min(car.maxHealth, car.health));
      bar.setAttribute("aria-valuenow", String(health));
      bar.setAttribute("aria-valuemax", String(car.maxHealth));
      bar.title = `${health} / ${car.maxHealth}`;
      bar.style.setProperty("--health-color", health > car.maxHealth * .5 ? "#57ee37" : health > car.maxHealth * .25 ? "#ffe13e" : "#ff4438");
      bar.querySelector("i")!.style.width = `${health / car.maxHealth * 100}%`;
      label.style.left = `${(p.x + 1) * width / 2}px`; label.style.top = `${(1 - p.y) * height / 2}px`;
    }
    this.updateDrones(session, playerName, player.targetIndex, width, height);
    const checkpoint = session.checkpoints[player.nextCheckpoint];
    this.waypoint.hidden = !checkpoint || session.finished;
    if (!checkpoint) return;
    const p = this.view.projectMarker(checkpoint.x / 256, heightAtTrack(track, checkpoint.x, checkpoint.y) + 3.5, checkpoint.y / 256);
    const placement = raceWaypointPlacement(p, width, height);
    this.waypoint.style.left = `${placement.x}px`; this.waypoint.style.top = `${placement.y}px`;
    this.waypoint.dataset.offscreen = String(placement.offscreen);
    this.arrow.style.transform = `rotate(${placement.angle}deg)`;
    this.waypoint.querySelector("span")!.textContent = `游标 ${player.nextCheckpoint + 1} · ${Math.round(Math.hypot(checkpoint.x - player.x, checkpoint.y - player.y) / 256 * 4)} m${p.behind ? " · 后方" : ""}`;
  }
  private updateDrones(session: RaceSession, playerName: string, selected: number, width: number, height: number): void {
    const active = new Set<number>();
    for (const drone of session.combat.drones) {
      if (drone.health <= 0 || drone.phase !== "hunting") continue;
      active.add(drone.id);
      const index = drone.id + 8;
      let label = this.droneLabels.get(drone.id);
      if (!label) {
        label = document.createElement("button"); label.type = "button"; label.className = "race-player-marker race-drone-marker";
        label.dataset.drone = String(drone.id);
        const name = document.createElement("span"), bar = document.createElement("span");
        name.className = "race-player-name"; name.textContent = "致命蜘蛛";
        bar.className = "race-health-bar"; bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", "蜘蛛耐久");
        bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", String(RACE_DRONE_HEALTH));
        bar.append(document.createElement("i")); label.append(name, bar);
        label.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); this.select(index); });
        this.droneLabels.set(drone.id, label); this.element.append(label);
      }
      const p = this.view.projectMarker(drone.x / 256, drone.z / 256 + .65, drone.y / 256), hostile = session.isHostile(playerName, drone.owner);
      label.hidden = p.behind || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      label.disabled = !hostile;
      label.classList.toggle("race-target-marker", index === selected); label.classList.toggle("race-friendly-marker", !hostile);
      const bar = label.querySelector<HTMLElement>(".race-health-bar")!;
      bar.setAttribute("aria-valuenow", String(drone.health)); bar.style.setProperty("--health-color", "#ff814b");
      bar.querySelector("i")!.style.width = String(drone.health / RACE_DRONE_HEALTH * 100) + "%";
      label.style.left = String((p.x + 1) * width / 2) + "px"; label.style.top = String((1 - p.y) * height / 2) + "px";
    }
    for (const [id, label] of this.droneLabels) if (!active.has(id)) { label.remove(); this.droneLabels.delete(id); }
  }

}
export const RACE_MARKERS_CSS = `
.race-object-markers{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.race-player-marker{position:absolute;transform:translate(-50%,-100%);border:1px solid #d87568;background:rgba(16,19,20,.72);padding:2px 5px;border-radius:0;color:#ffe5d8;font:12px "Fira Sans Condensed",Arial,sans-serif;text-shadow:1px 1px #000;white-space:nowrap;pointer-events:auto;cursor:crosshair}
.race-player-marker:disabled{opacity:1;pointer-events:none}.race-friendly-marker{border-color:#8dc8e4;color:#c5edff}.race-target-marker{border:2px solid #ffdf42;color:#ffff00;box-shadow:0 0 0 2px #26221b;font-weight:bold}.race-player-marker[hidden],.race-waypoint-marker[hidden]{display:none}
.race-drone-marker .race-health-bar{min-width:72px;height:7px}
.race-health-bar{display:block;position:relative;height:9px;min-width:110px;margin:4px 0 1px;background:#110e0c;border:1px solid #e4e0c8;outline:1px solid #000;box-shadow:0 1px 3px #000}.race-health-bar i{display:block;height:100%;background:repeating-linear-gradient(90deg,transparent 0,transparent 9px,#0008 9px,#0008 10px),var(--health-color);transition:width .08s linear}.race-player-status{display:block;color:#fff36b;font-size:15px;text-align:center;text-shadow:1px 2px #000}.race-player-status[hidden]{display:none}.race-invulnerable-marker{border-color:#fff36b}.race-incoming-marker .race-player-status{color:#ffcf43}
.race-waypoint-marker{position:absolute;z-index:2;pointer-events:none;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;color:#89ffff;text-shadow:1px 2px 2px #001b1c;font-weight:bold;white-space:nowrap}.race-waypoint-marker i{display:block;font-size:27px;font-style:normal;line-height:1}.race-waypoint-marker span{background:rgba(8,31,32,.8);border:1px solid #63dfe6;padding:3px 5px;font-size:12px}.race-waypoint-marker[data-offscreen=true]{color:#ffff6c}.race-waypoint-marker[data-offscreen=true] span{border-color:#ffff6c}
`;
