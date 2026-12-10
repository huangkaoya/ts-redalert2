import { RaceKillFeed, RACE_KILL_FEED_CSS } from "./RaceKillFeed";
import { RACE_REPAIR_COST, RACE_CHECKPOINT_REWARD } from "../../../../game/race/RaceBalance";
import type { RaceAudio } from "./RaceAudio";
import { RaceInventory, RACE_INVENTORY_CSS } from "./RaceInventory";
import { RaceMarkers, RACE_MARKERS_CSS, type RaceMarkerProjection } from "./RaceMarkers";
import { applyRaceHudSkin, RACE_HUD_CSS } from "./RaceHudSkin";
import { ActionType } from "../../../../game/action/ActionType";
import { RaceInputAction } from "../../../../game/action/RaceInputAction";
import {
  RACE_ITEM_LABEL,
  RACE_SKILL_LABEL,
  raceVehicleLabel,
} from "../../../../game/race/RaceCatalog";
import { isRaceGameModeId } from "../../../../game/race/RaceMode";
import { formatRaceTime } from "../../../../game/race/RaceTime";
import {
  raceCore,
  type RaceInputState,
} from "../../../../game/race/RaceCore";
const { EMPTY_RACE_INPUT } = raceCore;
import type { RaceSession } from "../../../../game/race/RaceSession";
import type { RaceTrackDefinition } from "../../../../game/race/RaceTrack";

interface RaceAction extends RaceInputState {
  actionType: number;
}
interface RacePlayOptions {
  game: {
    gameOpts: { gameMode: number };
    raceTrait?: { session?: RaceSession; track?: RaceTrackDefinition };
  };
  localPlayer: { name: string; isObserver: boolean };
  actionQueue: {
    getLast(): unknown;
    push(action: unknown): void;
  };
  actionFactory: { create(type: number): unknown };
  worldScene: {
    cameraPan: { setPan(point: { x: number; y: number }): void };
    onBeforeCameraUpdate: {
      subscribe(listener: () => void): void;
      unsubscribe(listener: () => void): void;
    };
  };
  raceWorldView?: RaceMarkerProjection & {
    setVisibleViewport?(width: number, height: number, left: number, top: number): void;
    onFrame: {
      subscribe(listener: (payload: number, sender: unknown) => void): void;
      unsubscribe(listener: (payload: number, sender: unknown) => void): void;
    };
  };
  renderableManager: {
    getRenderableByGameObject(object: object): unknown;
  };
  worldInteraction: {
    pausePanning(): void;
    unpausePanning(): void;
  };
  messageList?: { addSystemMessage(text: string, color: string): void };
  host: HTMLElement;
  driverNames: ReadonlyMap<string, string>;
  strings: { get(key: string): string };
  getMenuOpen: () => boolean;
  openMenu?: () => void;
  audio?: RaceAudio;
}

const DRIVE_KEYS = new Set([
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  " ",
  "e",
  "r",
  "f", "1", "2", "3", "4", "5", "6",
  "escape",
]);
export class RacePlayController {
  private readonly keys = new Set<string>();
  private readonly touch = new Set<string>();
  private readonly hud = document.createElement("div");
  private readonly map = document.createElement("canvas");
  private readonly mapBase = document.createElement("canvas");
  private readonly fields = new Map<string, HTMLElement>();
  private readonly onFrame = (): void => this.tick();
  private readonly onKeyDown = (e: KeyboardEvent): void =>
    this.handleKey(e, true);
  private readonly onKeyUp = (e: KeyboardEvent): void =>
    this.handleKey(e, false);
  private readonly onBlur = (): void => {
    this.keys.clear();
    this.touch.clear();
    this.itemLatch = this.skillLatch = this.resetLatch = this.fireLatch = false;
    this.pushInput({ ...EMPTY_RACE_INPUT });
  };
  private itemLatch = false;
  private skillLatch = false;
  private resetLatch = false;
  private fireLatch = false;
  private inventory?: RaceInventory;
  private markers?: RaceMarkers;
  private killFeed?: RaceKillFeed;
  private selectedItemSlot = 0;
  private selectedTarget = -1;
  private disposed = false;
  private lastMessage: string | undefined;
  private mapScale = 1;
  private mapOffset = { x: 0, y: 0 };
  constructor(private readonly options: RacePlayOptions) {}
  attach(): void {
    if (!isRaceGameModeId(this.options.game.gameOpts.gameMode)) return;
    this.options.worldInteraction.pausePanning();
    this.frameSource().subscribe(this.onFrame);
    window.addEventListener("keydown", this.onKeyDown, true);
    window.addEventListener("keyup", this.onKeyUp, true);
    window.addEventListener("blur", this.onBlur);
    this.mountHud();
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.frameSource().unsubscribe(this.onFrame);
    window.removeEventListener("keydown", this.onKeyDown, true);
    window.removeEventListener("keyup", this.onKeyUp, true);
    window.removeEventListener("blur", this.onBlur);
    this.hud.remove();
    this.options.audio?.dispose();
    this.options.worldInteraction.unpausePanning();
  }
  private frameSource(): {
    subscribe(listener: () => void): void;
    unsubscribe(listener: () => void): void;
  } {
    return (this.options.raceWorldView?.onFrame ??
      this.options.worldScene.onBeforeCameraUpdate) as {
      subscribe(listener: () => void): void;
      unsubscribe(listener: () => void): void;
    };
  }
  private mountHud(): void {
    this.hud.className = "ra2web-race-shell";
    const style = document.createElement("style");
    style.textContent = RACE_HUD_CSS + RACE_INVENTORY_CSS + RACE_MARKERS_CSS + RACE_KILL_FEED_CSS;
    const car = this.options.game.raceTrait?.session?.getCar(
      this.options.localPlayer.name,
    );
    if (!car) throw new Error("Race HUD requires a local driver");
    applyRaceHudSkin(this.hud, car.vehicleName);
    this.hud.appendChild(style);
    if (this.options.raceWorldView) {
      this.markers = new RaceMarkers({ projectMarker: (x, y, z) => {
        const p = this.options.raceWorldView!.projectMarker(x, y, z);
        const host = this.options.host.getBoundingClientRect(), hud = this.hud.getBoundingClientRect();
        return { x: ((p.x + 1) * host.width / 2 + host.left - hud.left) / hud.width * 2 - 1,
          y: 1 - ((1 - p.y) * host.height / 2 + host.top - hud.top) / hud.height * 2, behind: p.behind };
      } }, this.options.driverNames, this.options.strings, index => {
        const session = this.options.game.raceTrait?.session, target = session?.combat.targetAt(index);
        if (target && session?.combat.canTarget(this.options.localPlayer.name, target)) this.selectedTarget = index;
      });
      this.hud.appendChild(this.markers.element);
    }
    const field = (name: string, tag = "strong"): HTMLElement => {
      const node = document.createElement(tag);
      this.fields.set(name, node);
      return node;
    };
    const group = (
      classes: string,
      parent: HTMLElement = this.hud,
    ): HTMLElement => {
      const node = document.createElement("div");
      node.className = classes;
      parent.appendChild(node);
      return node;
    };
    const top = group("race-top"),
      progress = group("race-progress race-panel", top),
      clock = group("race-clock race-panel");
    this.killFeed = new RaceKillFeed(name => this.driverName(name));
    this.hud.appendChild(this.killFeed.element);
    progress.append(field("position"), field("checkpoint", "small"));
    clock.append(field("time"), field("vehicle", "small"));
    const center = group("race-center");
    center.append(field("status"), field("target", "small"));
    group("race-toast").appendChild(field("message", "span"));
    const minimap = group("race-minimap race-panel");
    this.map.width = this.map.height = 240;
    this.mapBase.width = this.mapBase.height = 240;
    minimap.append(this.map);
    const mapLabel = document.createElement("small");
    mapLabel.textContent = "游标依次通过 · ＋维修厂 · ■箱子";
    minimap.append(mapLabel);
    const dash = group("race-dash race-panel"),
      speed = group("race-speed", dash),
      loadout = group("race-loadout", dash);
    speed.append(field("speed"));
    const unit = document.createElement("small");
    unit.textContent = "KM / H";
    speed.append(unit);
    loadout.append(field("item"), field("skill", "small"));
    const meter = group("race-meter", loadout);
    meter.append(field("charge", "i"));
    loadout.append(
      field("health", "small"),
      field("credits", "small"),
      field("repair", "small"),
    );
    this.inventory = new RaceInventory(index => {
      if (this.options.getMenuOpen() || this.options.localPlayer.isObserver) return;
      this.selectedItemSlot = index;
      this.itemLatch = true;
    });
    this.hud.appendChild(this.inventory.element);
    const controls = group("race-controls"),
      steer = group("race-steer");
    for (const [command, label] of [
      ["item", "道具 ␣"],
      ["skill", "技能 E"],
      ["brake", "刹车 S"],
      ["throttle", "油门 W"],
      ["fire", "攻击 F"],
    ])
      this.button(controls, command, label);
    this.button(steer, "left", "◀");
    this.button(steer, "right", "▶");
    this.button(this.hud, "menu", "菜单 Esc").classList.add("race-menu");
    const reset = this.button(this.hud, "reset", "复位 R");
    reset.classList.add("race-reset");
    reset.title = "返回最后通过的游标，保留进度、耐久、资金和道具";
    this.fields.set("reset", reset);
    const hint = group("race-hint");
    hint.textContent =
      "WASD / 方向键驾驶 · S 刹车 / 倒车 · 刹车＋转向漂移 · F 攻击 · E 技能 · 1–6 选道具 / 空格使用 · R 复位";
    this.options.host.appendChild(this.hud);
    this.drawMapBase();
  }
  private button(
    parent: HTMLElement,
    command: string,
    label: string,
  ): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "race-button";
    button.dataset.command = command;
    button.textContent = label;
    button.setAttribute("aria-label", label);
    parent.appendChild(button);
    const momentary = ["item", "skill", "reset", "menu"].includes(command);
    button.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if ((!momentary && command !== "fire") || this.options.getMenuOpen()) return;
      if (command === "menu") this.options.openMenu?.();
      else if (!this.options.localPlayer.isObserver) {
        if (command === "fire") this.fireLatch = true;
        else if (command === "item") this.itemLatch = true;
        else if (command === "skill") this.skillLatch = true;
        else this.resetLatch = true;
      }
    });
    button.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (momentary || this.options.getMenuOpen() || this.options.localPlayer.isObserver)
        return;
      if (e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      button.dataset.held = "true";
      this.touch.add(command);
    });
    const release = () => {
      this.touch.delete(command);
      button.dataset.held = "false";
    };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    return button;
  }
  private handleKey(event: KeyboardEvent, down: boolean): void {
    const key = event.key.toLowerCase();
    if (!DRIVE_KEYS.has(key)) return;
    if (!down) {
      this.keys.delete(key);
      return;
    }
    // Let application/browser shortcuts through, especially Alt+F fullscreen.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.options.getMenuOpen() || this.options.localPlayer.isObserver)
      return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    this.keys.add(key);
    if (!event.repeat) {
      if (key === " ") this.itemLatch = true;
      if (key === "e") this.skillLatch = true;
      if (key === "r") this.resetLatch = true;
      if (key === "f") this.fireLatch = true;
      if (/^[1-6]$/.test(key)) this.selectedItemSlot = Number(key) - 1;
      if (key === "escape") this.options.openMenu?.();
    }
  }
  private pushInput(input: RaceInputState): void {
    const last = this.options.actionQueue.getLast() as RaceAction | undefined;
    if (last?.actionType === ActionType.RaceInput) {
      last.steer = input.steer;
      last.throttle = input.throttle;
      last.brake = input.brake;
      last.drift = input.drift;
      last.useItem ||= input.useItem;
      last.useSkill ||= input.useSkill;
      last.reset ||= input.reset;
      last.fire ||= input.fire; // A quick tap must survive until the next lockstep packet.
      if (input.useItem || !last.useItem) last.itemSlot = input.itemSlot;
      last.targetIndex = input.targetIndex;
      return;
    }
    const action = this.options.actionFactory.create(
      ActionType.RaceInput,
    ) as RaceAction;
    Object.assign(action, input);
    this.options.actionQueue.push(action);
  }
  private tick(): void {
    if (this.disposed) return;
    const menu = this.options.getMenuOpen();
    this.hud.style.visibility = menu ? "hidden" : "visible";
    this.fitHudToViewport();
    this.renderHud();
    const session = this.options.game.raceTrait?.session;
    if (session) this.options.audio?.update(session, menu || document.hidden);
    if (menu) {
      this.keys.clear();
      this.touch.clear();
      this.itemLatch = this.skillLatch = this.resetLatch = this.fireLatch = false;
      this.pushInput({ ...EMPTY_RACE_INPUT });
      return;
    }
    if (
      this.options.localPlayer.isObserver ||
      this.options.game.raceTrait?.session?.finished
    )
      return;
    const left =
        this.keys.has("a") ||
        this.keys.has("arrowleft") ||
        this.touch.has("left"),
      right =
        this.keys.has("d") ||
        this.keys.has("arrowright") ||
        this.touch.has("right");
    const steer = left && !right ? -127 : right && !left ? 127 : 0;
    const brake =
      this.keys.has("s") ||
      this.keys.has("arrowdown") ||
      this.touch.has("brake")
        ? 127
        : 0;
    const input: RaceInputState = {
      steer,
      throttle:
        this.keys.has("w") ||
        this.keys.has("arrowup") ||
        this.touch.has("throttle")
          ? 127
          : 0,
      brake,
      drift: brake > 0 && Math.abs(steer) > 20,
      useItem: this.itemLatch,
      useSkill: this.skillLatch,
      reset: this.resetLatch,
      fire: this.fireLatch || this.keys.has("f") || this.touch.has("fire"),
      itemSlot: this.selectedItemSlot,
      targetIndex: this.selectedTarget,
    };
    this.pushInput(input);
    this.options.audio?.command(input);
    this.itemLatch = this.skillLatch = this.resetLatch = this.fireLatch = false;
  }
  private fitHudToViewport(): void {
    // The legacy game canvas has a minimum size and may extend beyond a small window.
    // Keep racing controls inside its visible intersection, without changing the RTS viewport.
    const host = this.options.host.getBoundingClientRect();
    const insets = { left: Math.max(0, -host.left), right: Math.max(0, host.right - window.innerWidth),
      top: Math.max(0, -host.top), bottom: Math.max(0, host.bottom - window.innerHeight) };
    for (const side of ["left", "right", "top", "bottom"] as const) {
      const value = `${insets[side]}px`;
      if (this.hud.style[side] !== value) this.hud.style[side] = value;
    }
    this.options.raceWorldView?.setVisibleViewport?.(this.hud.clientWidth, this.hud.clientHeight, insets.left, insets.top);
  }
  private set(name: string, value: string): void {
    const field = this.fields.get(name);
    if (field && field.textContent !== value) field.textContent = value;
  }
  private renderHud(): void {
    const session = this.options.game.raceTrait?.session,
      track = this.options.game.raceTrait?.track;
    if (!session || !track) return;
    const car =
      session.getCar(this.options.localPlayer.name) ?? session.cars[0];
    if (!car) return;
    const reset = this.fields.get("reset") as HTMLButtonElement | undefined;
    if (reset)
      reset.disabled = this.options.localPlayer.isObserver || session.finished ||
        session.countdown > 0 || car.respawnTicks > 0;
    this.inventory?.update(car.inventory, this.selectedItemSlot, session.finished || session.countdown > 0 || car.respawnTicks > 0);
    this.markers?.update(session, track, car.playerName, this.hud.clientWidth, this.hud.clientHeight);
    const rank = session.standings().findIndex((c) => c === car) + 1;
    this.killFeed?.update(session.combat.events, session.tick);
    this.set("position", `${rank} / ${session.cars.length}`);
    this.set(
      "checkpoint",
      `圈数 ${Math.min(car.lap + 1, session.lapsToWin)}/${session.lapsToWin} · 游标 ${car.nextCheckpoint}/${session.checkpoints.length}`,
    );
    this.set("time", formatRaceTime(session.tick));
    this.set("vehicle", raceVehicleLabel(car.vehicleName, this.options.strings));
    this.set("credits", `资金 $${car.credits}`);
    const nearDepot = track.repairDepots.some(
      (p) => Math.hypot(p.x - car.x, p.y - car.y) < 700,
    );
    this.set(
      "repair",
      car.repairPhase !== "none"
        ? `维修 $${RACE_REPAIR_COST} / 点 · 油门退出`
        : nearDepot
          ? session.combat.infested(car)
            ? "驶入平台刹停清除蜘蛛"
            : car.credits >= RACE_REPAIR_COST
              ? "驶入平台刹停维修"
              : `资金不足 · 通过游标获得 $${RACE_CHECKPOINT_REWARD}`
          : "",
    );
    const target = session.checkpoints[car.nextCheckpoint];
    this.set(
      "status",
      session.finished
        ? session.winnerName === car.playerName
          ? "赢得比赛"
          : "比赛结束"
        : session.countdown > 0
          ? String(Math.ceil(session.countdown / 15))
          : car.respawnTicks > 0
            ? `${car.wreckReason === "reset" ? "复位" : "重生"} ${Math.ceil(car.respawnTicks / 15)}`
            : car.repairPhase !== "none"
              ? car.repairPhase === "lifting"
                ? "机械臂升起"
                : car.repairPhase === "lowering"
                  ? "维修结束 · 下降"
                  : "正在维修"
              : car.airborne
                ? "飞跃"
                : car.drifting
                  ? "漂移"
                  : car.nitroTicks > 0
                    ? "加速"
                    : "",
    );
    this.set(
      "target",
      session.finished
        ? `${this.driverName(session.winnerName!)} 率先完成 ${session.lapsToWin} 圈`
        : car.respawnTicks > 0
          ? `${car.wreckReason === "reset" ? "手动复位" : car.wreckReason === "water" ? "落水" : car.wreckReason === "rollover" ? "翻车" : "耐久耗尽"} · 返回最后通过的游标`
          : target
            ? `下一游标 ${car.nextCheckpoint + 1}  ·  ${Math.round((Math.hypot(target.x - car.x, target.y - car.y) / 256) * 4)} m`
            : "",
    );
    this.set(
      "speed",
      String(Math.round((Math.hypot(car.velX, car.velY) / 256) * 15 * 4 * 3.6)),
    );
    this.set(
      "item",
      `道具 ${this.selectedItemSlot + 1}/6 · ${car.inventory[this.selectedItemSlot] ? RACE_ITEM_LABEL[car.inventory[this.selectedItemSlot]!] : "空格"}`,
    );
    this.set(
      "skill",
      `${RACE_SKILL_LABEL[car.skill]} · ${Math.round((car.skillCharge / car.skillMax) * 100)}%`,
    );
    this.set(
      "health",
      `耐久 ${Math.round(car.health / car.maxHealth * 100)}%${car.drifting ? ` · 漂移蓄能 ${Math.round((car.driftCharge / 60) * 100)}%` : ""}`,
    );
    const charge = this.fields.get("charge");
    if (charge)
      charge.style.width = `${(car.skillCharge / car.skillMax) * 100}%`;
    if (session.message && session.message !== this.lastMessage) {
      this.lastMessage = session.message;
      this.set(
        "message",
        session.cars.reduce(
          (message, driver) =>
            message.replace(
              driver.playerName,
              this.driverName(driver.playerName),
            ),
          session.message,
        ),
      );
    }
    this.drawMap();
  }
  private driverName(name: string): string {
    const displayName = this.options.driverNames.get(name);
    if (displayName === undefined)
      throw new Error(`Race HUD driver is missing: ${name}`);
    return displayName;
  }
  private drawMapBase(): void {
    const track = this.options.game.raceTrait?.track,
      ctx = this.mapBase.getContext("2d");
    if (!track || !ctx) return;
    const cells = [...track.cells.values()],
      minX = Math.min(...cells.map((c) => c.rx)),
      minY = Math.min(...cells.map((c) => c.ry)),
      maxX = Math.max(...cells.map((c) => c.rx)),
      maxY = Math.max(...cells.map((c) => c.ry));
    this.mapScale = 222 / Math.max(maxX - minX, maxY - minY);
    this.mapOffset = {
      x: 9 - minX * this.mapScale,
      y: 9 - minY * this.mapScale,
    };
    for (const c of cells) {
      ctx.fillStyle = c.bridge
        ? "#98b9bc"
        : c.terrain === 9
          ? "#264c60"
          : c.kind === "track"
            ? "#779299"
            : c.kind === "blocked"
              ? "#344754"
              : track.theater === "SNOW"
                ? "#a6c0c4"
                : "#638975";
      ctx.fillRect(
        c.rx * this.mapScale + this.mapOffset.x,
        c.ry * this.mapScale + this.mapOffset.y,
        this.mapScale + 0.5,
        this.mapScale + 0.5,
      );
    }
  }
  private drawMap(): void {
    const session = this.options.game.raceTrait?.session,
      ctx = this.map.getContext("2d");
    if (!session || !ctx) return;
    ctx.clearRect(0, 0, 240, 240);
    ctx.drawImage(this.mapBase, 0, 0);
    for (const crate of session.items) {
      if (crate.cooldown > 0) continue;
      const x = crate.x / 256 * this.mapScale + this.mapOffset.x, y = crate.y / 256 * this.mapScale + this.mapOffset.y;
      ctx.fillStyle = "#1b1609"; ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = session.tick % 18 < 9 ? "#fff071" : "#ffbf2c"; ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.fillStyle = "#6c471a"; ctx.fillRect(x - 1, y - 3, 2, 6); ctx.fillRect(x - 3, y - 1, 6, 2);
    }
    for (const depot of this.options.game.raceTrait?.track?.repairDepots ??
      []) {
      const x = (depot.x / 256) * this.mapScale + this.mapOffset.x,
        y = (depot.y / 256) * this.mapScale + this.mapOffset.y;
      ctx.fillStyle = "#191919";
      ctx.fillRect(x - 6, y - 6, 12, 12);
      ctx.fillStyle = "#80ff6b";
      ctx.fillRect(x - 1, y - 5, 3, 11);
      ctx.fillRect(x - 5, y - 1, 11, 3);
    }
    const car =
      session.getCar(this.options.localPlayer.name) ?? session.cars[0];
    session.checkpoints.forEach((p, i) => {
      const x = (p.x / 256) * this.mapScale + this.mapOffset.x,
        y = (p.y / 256) * this.mapScale + this.mapOffset.y;
      ctx.fillStyle =
        i === car.nextCheckpoint
          ? "#98ffff"
          : i < car.nextCheckpoint
            ? "#74a19b"
            : "#ebbe71";
      ctx.beginPath();
      ctx.arc(x, y, i === car.nextCheckpoint ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "bold 9px system-ui";
      ctx.fillStyle = "#fff";
      ctx.fillText(String(i + 1), x + 5, y - 4);
    });
    for (const c of session.cars) {
      if (c.retiredReason) continue;
      const x = (c.x / 256) * this.mapScale + this.mapOffset.x,
        y = (c.y / 256) * this.mapScale + this.mapOffset.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((c.facing * Math.PI) / 180);
      ctx.fillStyle = c === car ? "#fff" : "#ff8375";
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-3, -3);
      ctx.lineTo(-3, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}
export function isRaceInputAction(value: unknown): value is RaceInputAction {
  return value instanceof RaceInputAction;
}
