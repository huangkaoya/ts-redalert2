import { Strings } from "../data/Strings";
import { Engine } from "../engine/Engine";
import { Renderer } from "../engine/gfx/Renderer";
import { UiAnimationLoop } from "../engine/UiAnimationLoop";
import {
  LobbyType,
  PlayerStatus,
  SlotOccupation,
  SlotType,
} from "../gui/screen/mainMenu/lobby/component/viewmodel/lobby";
import { UiScene } from "../gui/UiScene";
import { MainMenu } from "../gui/screen/mainMenu/component/MainMenu";
import { Rules } from "../game/rules/Rules";
import { LobbyForm } from "../gui/screen/mainMenu/lobby/component/LobbyForm";
import { JsxRenderer } from "../gui/jsx/JsxRenderer";
import { CompositeDisposable } from "../util/disposable/CompositeDisposable";
import { jsx } from "../gui/jsx/jsx";
import { HtmlView } from "../gui/jsx/HtmlView";
import {
  aiUiNames,
  NO_TEAM_ID,
  RANDOM_START_POS,
} from "../game/gameopts/constants";
import { PlayerRankType } from "../network/ladder/PlayerRankType";
import { LadderType } from "../network/ladder/wladderConfig";
import { asTesterFacade } from "./TesterBridge";
import type { JsxComponentConstructor } from "../gui/jsx/JsxTypes";

type LobbyStrings = Pick<Strings, "get">;

let __export_LobbyFormTester: typeof r;
class r {
  static disposables = new CompositeDisposable();

  static main(root: HTMLElement, strings: LobbyStrings): void {
    const renderer = new Renderer(800, 600);
    (renderer.init(root),
      renderer.initStats(document.body),
      this.disposables.add(renderer));
    const scene = UiScene.factory({
      x: 0,
      y: 0,
      width: 800,
      height: 600,
    });
    this.disposables.add(scene);
    const width = 800;
    const height = 600;
    const bounds = {
      x: Math.max(0, (scene.viewport.width - width) / 2),
      y: Math.max(0, (scene.viewport.height - height) / 2),
      width,
      height,
    };
    const jsxRenderer = new JsxRenderer(
      Engine.getImages(),
      Engine.getPalettes(),
      scene.camera,
      undefined,
    );
    const mainMenu = new MainMenu(
      bounds,
      asTesterFacade(Engine.getImages()),
      asTesterFacade(jsxRenderer),
      "dummy.webm",
    );
    scene.add(mainMenu);
    const rules = new Rules(Engine.getRules());
    const countryUiNameEntries: [string, string][] = [
      ["Random", "GUI:RandomEx"],
      ["Observer", "GUI:Observer"],
    ];
    const countryUiNames = new Map<string, string>(
      countryUiNameEntries.concat(
        rules
          .getMultiplayerCountries()
          .map((country) => [country.name, country.uiName] as [string, string]),
      ),
    );
    const [form] = jsxRenderer.render(
      jsx(asTesterFacade<JsxComponentConstructor>(HtmlView), {
        x: bounds.x,
        y: bounds.y,
        component: LobbyForm,
        props: {
          strings,
          countryUiNames,
          countryUiTooltips: new Map(),
          availablePlayerCountries: ["Random"].concat(
            rules.getMultiplayerCountries().map((country) => country.name),
          ),
          availablePlayerColors: [""].concat(
            [...rules.getMultiplayerColors().values()].map((color) =>
              color.asHexString(),
            ),
          ),
          maxTeams: 4,
          availableAiNames: aiUiNames,
          availableStartPositions: new Array(8)
            .fill(0)
            .map((_value, index) => index),
          activeSlotIndex: 0,
          teamsAllowed: !0,
          teamsRequired: !1,
          lobbyType: LobbyType.MultiplayerHost,
          playerSlots: [
            {
              name: "Player 1",
              type: SlotType.Player,
              occupation: SlotOccupation.Occupied,
              country: "French",
              color: "#2269d4",
              startPos: RANDOM_START_POS,
              team: NO_TEAM_ID,
              status: PlayerStatus.Host,
              ping: 50,
              playerProfile: {
                name: "Player 1",
                rank: 2,
                rankType: PlayerRankType.Private,
                points: 100,
                ladder: {
                  id: 0,
                  name: "1v1",
                  divisionName: "Test ladder",
                  type: LadderType.Solo1v1,
                },
                wins: 0,
                losses: 0,
              },
            },
            {
              name: "Player 2",
              type: SlotType.Player,
              occupation: SlotOccupation.Occupied,
              country: "Russians",
              color: "#ff1818",
              startPos: 1,
              team: 0,
              status: PlayerStatus.Ready,
              ping: 300,
            },
            {
              name: "Open",
              type: SlotType.Player,
              occupation: SlotOccupation.Open,
              country: "Random",
              color: "",
              startPos: RANDOM_START_POS,
              team: NO_TEAM_ID,
              status: PlayerStatus.NotReady,
            },
            {
              type: SlotType.Observer,
              occupation: SlotOccupation.Open,
              country: "Observer",
              color: "",
              startPos: RANDOM_START_POS,
              team: NO_TEAM_ID,
              status: PlayerStatus.NotReady,
            },
          ],
          shortGame: !0,
          mcvRepacks: !0,
          cratesAppear: !0,
          superWeapons: !0,
          buildOffAlly: !0,
          destroyableBridges: !0,
          multiEngineer: !1,
          multiEngineerCount: 3,
          noDogEngiKills: !1,
          instantCapture: !0,
          delayedOils: !1,
          gameSpeed: 6,
          credits: 1e4,
          unitCount: 10,
          messages: [],
          mpDialogSettings: rules.mpDialogSettings,
          onSendMessage: () => {},
          onCountrySelect: (country: string) => {
            console.log("selected country", country);
          },
          onColorSelect: (color: string) => {
            console.log("selected color", color);
          },
          onStartPosSelect: (startPos: number) => {
            console.log("selected start pos", startPos);
          },
          onTeamSelect: (team: number) => {
            console.log("selected team", team);
          },
          onSlotChange: (occupation: SlotOccupation, index: number) => {
            console.log("changed slot", occupation, index);
          },
          onToggleShortGame: (enabled: boolean) => console.log(enabled),
          onToggleMcvRepacks: (enabled: boolean) => console.log(enabled),
          onToggleCratesAppear: (enabled: boolean) => console.log(enabled),
          onToggleSuperWeapons: (enabled: boolean) => console.log(enabled),
          onToggleBuildOffAlly: (enabled: boolean) => console.log(enabled),
          onToggleDestroyableBridges: (enabled: boolean) =>
            console.log(enabled),
          onToggleMultiEngineer: (enabled: boolean) => console.log(enabled),
          onToggleNoDogEngiKills: (enabled: boolean) => console.log(enabled),
          onToggleInstantCapture: (enabled: boolean) => console.log(enabled),
          onToggleDelayedOils: (enabled: boolean) => console.log(enabled),
          onChangeGameSpeed: (speed: number) => console.log(speed),
          onChangeCredits: (credits: number) => console.log(credits),
          onChangeUnitCount: (unitCount: number) => console.log(unitCount),
        },
      }),
    );
    (mainMenu.add(form), renderer.addScene(scene));
    const animationLoop = new UiAnimationLoop(renderer);
    (animationLoop.start(),
      this.disposables.add(animationLoop),
      root.appendChild(scene.getHtmlContainer().getElement()),
      this.disposables.add(() =>
        root.removeChild(scene.getHtmlContainer().getElement()),
      ));
  }

  static destroy(): void {
    this.disposables.dispose();
  }
}
__export_LobbyFormTester = r;
export { __export_LobbyFormTester as LobbyFormTester };
