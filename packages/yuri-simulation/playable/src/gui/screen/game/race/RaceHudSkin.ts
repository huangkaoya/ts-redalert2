const alliedTop = "/yuri-assets/client-res/race-hud/1-top.png";
const alliedSides = "/yuri-assets/client-res/race-hud/1-side2b.png";
const alliedBottom = "/yuri-assets/client-res/race-hud/1-side3.png";
const alliedButton = "/yuri-assets/client-res/race-hud/1-sidebttn.png";
const alliedBar = "/yuri-assets/client-res/race-hud/1-bttnbkgd.png";
const sovietTop = "/yuri-assets/client-res/race-hud/2-top.png";
const sovietSides = "/yuri-assets/client-res/race-hud/2-side2b.png";
const sovietBottom = "/yuri-assets/client-res/race-hud/2-side3.png";
const sovietButton = "/yuri-assets/client-res/race-hud/2-sidebttn.png";
const sovietBar = "/yuri-assets/client-res/race-hud/2-bttnbkgd.png";

export function applyRaceHudSkin(root: HTMLElement, vehicle: string): void {
  const allied = ["MTNK", "FV", "SREF", "APOC", "BGGY"].includes(vehicle);
  const assets = allied
    ? [alliedTop, alliedSides, alliedBottom, alliedButton, alliedBar]
    : [sovietTop, sovietSides, sovietBottom, sovietButton, sovietBar];
  ["top", "sides", "bottom", "button", "bar"].forEach((name, i) =>
    root.style.setProperty(`--race-${name}`, `url("${assets[i]}")`),
  );
  root.dataset.side = allied ? "allied" : "soviet";
}

export const RACE_HUD_CSS = `
/* Inline canvas baselines otherwise add a scrollable gap to the scaled stage. */
:has(> .ra2web-race-shell)>canvas{display:block}
.ra2web-race-shell{position:absolute;inset:0;z-index:80;pointer-events:none;color:#ffff00;font:14px/1.35 "Fira Sans Condensed",Arial,sans-serif;text-shadow:1px 1px 1px #000;user-select:none}
.ra2web-race-shell *{box-sizing:border-box}
.race-panel{background:var(--race-top) center top/100% 22px no-repeat,var(--race-bottom) center bottom/100% 18px no-repeat,var(--race-sides) center/100% 50px repeat-y,rgba(0,0,0,.7);padding:25px 23px 21px}
.race-top{position:absolute;left:16px;top:12px;display:flex;gap:8px;align-items:stretch}.race-title{min-width:194px}.race-title small{display:block;color:#ddd;font-size:11px}.race-title strong{font-size:17px}.race-progress{min-width:182px}.race-progress strong{font-size:24px;line-height:1}.race-progress small{display:block;color:#ddd;font-size:12px}.race-clock{position:absolute;right:16px;top:12px;min-width:168px;text-align:center}.race-clock strong{font-size:22px}.race-clock small{display:block;color:#ddd}
.race-center{position:absolute;left:50%;top:20%;transform:translateX(-50%);text-align:center;white-space:nowrap}.race-center strong{font-size:clamp(24px,4vw,48px)}.race-center small{display:block;color:#fff;font-size:14px;text-shadow:1px 2px 2px #000}.race-toast{position:absolute;top:33%;left:50%;transform:translateX(-50%);padding:5px 14px;background:rgba(0,0,0,.65);color:#fff;font-size:13px;white-space:nowrap}.race-toast:has(span:empty){display:none}
.race-minimap{position:absolute;bottom:44px;left:16px;line-height:0}.race-minimap canvas{width:146px;height:146px;background:#000}.race-minimap small{display:block;line-height:1.3;color:#ddd;font-size:10px;text-align:center;margin-top:5px}
.race-dash{position:absolute;bottom:44px;left:50%;transform:translateX(-50%);display:flex;gap:18px;align-items:center}.race-speed{min-width:66px}.race-speed strong{font-size:43px;line-height:1;font-variant-numeric:tabular-nums}.race-speed small{display:block;color:#ddd;font-size:10px}.race-loadout{min-width:172px}.race-loadout small{display:block;color:#ddd;font-size:12px}.race-loadout strong{display:block;font-size:15px}.race-meter{height:7px;background:#292929;margin:6px 0;border:1px solid #888}.race-meter i{height:100%;display:block;background:#39b72d}.race-hint{position:absolute;left:0;right:0;bottom:0;height:32px;text-align:center;padding-top:7px;background:var(--race-bar) left top/52px 32px repeat-x;font-size:11px;color:#fff}
.race-controls{position:absolute;right:16px;bottom:44px;display:grid;grid-template-columns:repeat(2,98px);gap:6px}.race-button,#ra2web-root .ra2web-race-shell .race-button{pointer-events:auto;touch-action:none;cursor:pointer;border:0;border-radius:0;background:var(--race-button) center/100% 100% no-repeat;color:#ffff00;min-height:29px;padding:5px 9px;font:14px "Fira Sans Condensed",Arial,sans-serif;text-shadow:1px 1px #000}.race-button:active,.race-button[data-held=true]{filter:brightness(1.4)}.race-menu,.race-reset{position:absolute;right:36px;width:126px}.race-menu{top:116px}.race-reset{top:151px}.race-button:disabled{cursor:default;filter:brightness(.55)}.race-steer{display:none;position:absolute;left:12px;bottom:42px;gap:8px}.race-steer .race-button{width:58px;height:44px}
@media(max-width:900px),(pointer:coarse){.race-top{left:8px;top:8px;gap:3px}.race-panel{padding:20px 18px 18px;background-size:100% 17px,100% 16px,100% 50px,auto}.race-title{min-width:0;max-width:165px}.race-title strong{font-size:13px}.race-title small{font-size:9px}.race-progress{min-width:150px}.race-progress strong{font-size:20px}.race-progress small{font-size:10px}.race-clock{right:8px;top:8px;min-width:140px}.race-clock strong{font-size:18px}.race-minimap{bottom:102px;left:8px}.race-minimap canvas{width:100px;height:100px}.race-minimap small{font-size:8px}.race-dash{bottom:43px;gap:7px}.race-speed{min-width:45px}.race-speed strong{font-size:30px}.race-loadout{min-width:130px}.race-loadout strong{font-size:12px}.race-loadout small{font-size:10px}.race-controls{right:8px;grid-template-columns:repeat(2,76px)}.race-steer{display:flex}.race-menu,.race-reset{right:16px}.race-menu{top:93px}.race-reset{top:128px}.race-hint{font-size:9px}.race-center{top:24%}}
@media(max-width:590px){.race-title{display:none}.race-dash{bottom:142px;left:auto;right:8px;transform:none}.race-progress{min-width:143px}.race-toast{max-width:95%;white-space:normal;font-size:11px}.race-center small{font-size:11px}.race-hint{font-size:8px}}
`;
