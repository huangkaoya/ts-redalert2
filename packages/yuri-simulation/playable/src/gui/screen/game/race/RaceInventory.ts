const nitro = "/yuri-assets/client-res/race-hud/item-nitro.png";
const repair = "/yuri-assets/client-res/race-hud/item-repair.png";
const ironCurtain = "/yuri-assets/client-res/race-hud/item-ironCurtain.png";
const oilSlick = "/yuri-assets/client-res/race-hud/item-oilSlick.png";
const empNeedle = "/yuri-assets/client-res/race-hud/item-empNeedle.png";
const homingRocket = "/yuri-assets/client-res/race-hud/item-homingRocket.png";
const deathDrone = "/yuri-assets/client-res/race-hud/item-deathDrone.png";
const guidedRocket = "/yuri-assets/client-res/race-hud/item-guidedRocket.png";
import { RACE_ITEM_LABEL, RACE_ITEM_DESCRIPTION, type RaceItemId } from "../../../../game/race/RaceCatalog";

const icons: Record<RaceItemId, string> = { nitro, repair, ironCurtain, oilSlick, empNeedle, homingRocket, deathDrone, guidedRocket };

/** Native battle cameos, 60x48 cells, 3px gutters and yellow selection outline. */
export class RaceInventory {
  readonly element = document.createElement("div");
  private readonly slots: HTMLButtonElement[] = [];
  constructor(use: (index: number) => void) {
    this.element.className = "race-inventory";
    this.element.setAttribute("aria-label", "道具栏，1 至 6 选择，空格使用");
    for (let i = 0; i < 6; i++) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "race-cameo-slot";
      button.dataset.slot = String(i);
      const number = document.createElement("b"), label = document.createElement("span"), icon = document.createElement("img");
      number.textContent = String(i + 1); icon.alt = ""; icon.draggable = false;
      button.append(icon, number, label);
      button.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); use(i); });
      button.addEventListener("pointerdown", e => e.stopPropagation());
      this.element.append(button); this.slots.push(button);
    }
  }
  update(inventory: Array<RaceItemId | undefined>, selected: number, disabled: boolean): void {
    this.slots.forEach((button, index) => {
      const item = inventory[index], img = button.querySelector("img")!;
      if (item && img.getAttribute("src") !== icons[item]) img.src = icons[item];
      img.hidden = !item;
      button.querySelector("span")!.textContent = item ? RACE_ITEM_LABEL[item] : "空";
      button.title = item ? `${index + 1} · ${RACE_ITEM_LABEL[item]} · 点击使用${RACE_ITEM_DESCRIPTION[item] ? " · " + RACE_ITEM_DESCRIPTION[item] : ""}` : `${index + 1} · 空道具格`;
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-pressed", String(index === selected));
      button.disabled = disabled;
    });
  }
}
export const RACE_INVENTORY_CSS = `
.race-inventory{position:absolute;right:24px;bottom:162px;display:grid;grid-template-columns:repeat(2,60px);gap:2px 3px;pointer-events:auto;padding:5px;background:#101010;border:1px solid #5c6568}
.race-cameo-slot{position:relative;width:60px;height:48px;padding:0;border:0;border-radius:0;background:#121619;cursor:pointer;color:#ffff00;font:12px "Fira Sans Condensed",Arial,sans-serif;touch-action:manipulation}
.race-cameo-slot img{width:60px;height:48px;display:block}.race-cameo-slot img[hidden]{display:none}.race-cameo-slot span{position:absolute;bottom:1px;left:1px;right:1px;text-align:center;color:#fff;background:rgba(0,0,0,.76);font-size:10px;text-shadow:1px 1px #000}.race-cameo-slot b{position:absolute;right:2px;top:0;text-shadow:1px 1px #000}.race-cameo-slot:hover,.race-cameo-slot[aria-pressed=true]{outline:1px solid #ff0;outline-offset:-1px}.race-cameo-slot:disabled{filter:brightness(.55);cursor:default}
@media(max-width:900px),(pointer:coarse){.race-inventory{right:12px;bottom:160px}}
@media(max-width:590px){.race-inventory{right:8px;top:168px;bottom:auto}.race-dash{left:8px;right:auto;bottom:160px}.race-minimap{left:8px;bottom:auto;top:100px}.race-minimap canvas{width:76px;height:76px}.race-minimap small{max-width:76px;font-size:8px}}
@media(max-height:520px){.race-title{display:none}.race-inventory{grid-template-columns:repeat(3,60px);left:50%;right:auto;top:auto;bottom:148px;transform:translateX(-50%)}.race-dash{left:50%;right:auto;top:8px;bottom:auto;transform:translateX(-50%);gap:7px}.race-dash .race-loadout{min-width:120px}.race-dash .race-speed{min-width:35px}.race-minimap{left:8px;top:100px;bottom:auto}.race-minimap canvas{width:68px;height:68px}.race-minimap small{max-width:68px;font-size:8px}}
@media(max-height:520px) and (min-width:700px){.race-inventory{left:130px;transform:none}}
`;
