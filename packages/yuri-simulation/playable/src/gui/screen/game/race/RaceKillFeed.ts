import type { RaceEffectEvent } from "../../../../game/race/RaceTypes";
import { RACE_KILL_REWARD } from "../../../../game/race/RaceBalance";
import { formatRaceTime } from "../../../../game/race/RaceTime";

/** A bounded battle log above the road, using the HUD's existing font/colors. */
export class RaceKillFeed {
  readonly element = document.createElement("div");
  private signature = "";
  constructor(private readonly name: (name: string) => string) {
    this.element.className = "race-kill-feed";
    this.element.setAttribute("role", "log");
    this.element.setAttribute("aria-label", "击杀战报");
    this.element.setAttribute("aria-live", "polite");
    this.element.addEventListener("pointerdown", e => e.stopPropagation());
    this.element.addEventListener("wheel", e => e.stopPropagation());
  }
  update(events: readonly RaceEffectEvent[], tick: number): void {
    const kills = events.filter(e => e.type === "kill" && tick - e.tick <= 180).slice(-12);
    const signature = kills.map(e => e.id).join(",");
    if (signature === this.signature) return;
    this.signature = signature;
    this.element.replaceChildren();
    this.element.hidden = !kills.length;
    for (const event of kills) {
      const row = document.createElement("div"), time = document.createElement("small"), killer = document.createElement("b"), victim = document.createElement("span"), reward = document.createElement("em");
      row.className = "race-kill-row"; row.dataset.eventId = String(event.id);
      time.textContent = formatRaceTime(event.tick);
      killer.textContent = this.name(event.owner);
      victim.textContent = this.name(event.detail);
      reward.textContent = `+$${RACE_KILL_REWARD}`;
      row.append(time, killer, document.createTextNode(" 击毁 "), victim, reward);
      this.element.append(row);
    }
    this.element.scrollTop = this.element.scrollHeight;
  }
}
export const RACE_KILL_FEED_CSS = `
.race-kill-feed{position:absolute;left:220px;right:206px;top:16px;max-height:91px;overflow-y:auto;overscroll-behavior:contain;pointer-events:auto;scrollbar-width:thin;scrollbar-color:#81765d #161719;font-size:12px;color:#eee;line-height:1.4}
.race-kill-feed[hidden],.race-kill-feed:empty{display:none}.race-kill-row{display:flex;align-items:center;gap:5px;padding:4px 8px;margin-bottom:2px;background:rgba(0,0,0,.68);border-bottom:1px solid #766d54;animation:race-kill-arrive .2s ease-out}.race-kill-row b{color:#ffed64}.race-kill-row span{color:#ffb1a1}.race-kill-row small{color:#aaa;font-size:10px}.race-kill-row b,.race-kill-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.race-kill-row em{margin-left:auto;color:#f2d480;font-size:11px;font-style:normal;white-space:nowrap}
@keyframes race-kill-arrive{from{opacity:.2;transform:translateY(6px)}to{opacity:1;transform:none}}
@media(max-width:900px),(pointer:coarse){.race-kill-feed{left:168px;right:158px;top:10px;font-size:11px;max-height:74px}.race-kill-row{gap:3px;padding:3px 4px}.race-kill-row small{display:none}}
@media(max-width:590px){.race-kill-feed{left:154px;right:150px;max-height:72px;font-size:10px}.race-kill-row{flex-wrap:wrap}.race-kill-row em{display:none}}
@media(max-width:420px){.race-kill-feed{left:8px;right:8px;top:82px;max-height:46px}.race-kill-row{flex-wrap:nowrap}}
@media(max-height:520px){.race-kill-feed{top:auto;bottom:38px;left:150px;right:224px;max-height:46px}}
@media(max-height:520px) and (max-width:900px){.race-kill-feed{right:174px}}
@media(prefers-reduced-motion:reduce){.race-kill-row{animation:none}}
`;
