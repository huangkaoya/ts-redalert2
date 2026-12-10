import './SkirmishTestPanel.css';

export interface SkirmishTestPanelHouse {
  slot: number;
  label: string;
  color: string;
  defeated: boolean;
}

interface SkirmishTestPanelActions {
  switchHouse(slot: number): void;
  togglePause(): void;
  step(): void;
  toggleView(): void;
  restart(): void;
  end(): void;
}

export class SkirmishTestPanel {
  private readonly root: HTMLElement;
  private readonly toggle: HTMLButtonElement;
  private readonly controls: HTMLElement;
  private readonly houseButtons: HTMLElement;
  private readonly pause: HTMLButtonElement;
  private readonly step: HTMLButtonElement;
  private readonly view: HTMLButtonElement;
  private houses: readonly SkirmishTestPanelHouse[] = [];

  constructor(
    private readonly parent: HTMLElement,
    private readonly strings: StringLookup,
    private readonly actions: SkirmishTestPanelActions,
  ) {
    const document = parent.ownerDocument;
    this.root = document.createElement('section');
    this.root.className = 'ra2web-skirmish-test-panel';
    this.root.dataset.testid = 'skirmish-test-panel';
    this.root.setAttribute('aria-label', strings.get('TS:TestModeBattle'));

    this.toggle = this.createButton('toggle', strings.get('TS:TestModeBattle'), () => {
      this.controls.hidden = !this.controls.hidden;
      this.toggle.setAttribute('aria-expanded', String(!this.controls.hidden));
    });
    this.toggle.setAttribute('aria-expanded', 'false');

    this.controls = document.createElement('div');
    this.controls.className = 'skirmish-test-controls';
    this.controls.hidden = true;
    this.houseButtons = document.createElement('div');
    this.houseButtons.className = 'skirmish-test-house-buttons';
    const commands = document.createElement('div');
    commands.className = 'skirmish-test-commands';
    this.pause = this.createButton('pause', strings.get('TS:TestModePause'), actions.togglePause);
    this.step = this.createButton('step', strings.get('TS:TestModeStep'), actions.step);
    this.view = this.createButton('view', strings.get('TS:TestModeFullMap'), actions.toggleView);
    commands.append(
      this.pause, this.step, this.view,
      this.createButton('restart', strings.get('TS:TestModeRestart'), actions.restart),
      this.createButton('end', strings.get('TS:TestModeEnd'), actions.end),
    );
    this.controls.append(this.houseButtons, commands);
    this.root.append(this.toggle, this.controls);
    parent.append(this.root);
    document.addEventListener('keydown', this.onKeyDown, true);
  }

  private createButton(id: string, label: string, onClick: () => void): HTMLButtonElement {
    const button = this.parent.ownerDocument.createElement('button');
    button.type = 'button';
    button.dataset.testid = `skirmish-test-${id}`;
    button.textContent = label;
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick();
    });
    return button;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.root.hidden || event.repeat || !event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return;
    const match = /^Digit([1-8])$/.exec(event.code);
    const slot = match ? Number(match[1]) : 0;
    if (!this.houses.some((house) => house.slot === slot && !house.defeated)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.actions.switchHouse(slot);
  };

  update(houses: readonly SkirmishTestPanelHouse[], selected: number, paused: boolean, fullMap: boolean): void {
    if (this.houses !== houses || this.root.dataset.activeSlot !== String(selected)) {
      this.houses = houses;
      this.root.dataset.activeSlot = String(selected);
      const active = houses.find((house) => house.slot === selected);
      this.toggle.textContent = active
        ? this.strings.get('TS:TestModeActiveHouse', active.label)
        : this.strings.get('TS:TestModeBattle');
      this.toggle.style.setProperty('--test-house-color', active?.color ?? 'currentColor');
      this.houseButtons.replaceChildren(...houses.map((house) => {
        const button = this.createButton(`house-${house.slot}`, house.label, () => this.actions.switchHouse(house.slot));
        button.style.setProperty('--test-house-color', house.color);
        button.disabled = house.defeated;
        button.setAttribute('aria-pressed', String(house.slot === selected));
        button.setAttribute('aria-keyshortcuts', `Alt+Shift+${house.slot}`);
        button.title = `Alt+Shift+${house.slot}`;
        return button;
      }));
    }
    this.pause.textContent = this.strings.get(paused ? 'TS:TestModeContinue' : 'TS:TestModePause');
    this.pause.setAttribute('aria-pressed', String(paused));
    this.step.disabled = !paused;
    this.view.textContent = this.strings.get(fullMap ? 'TS:TestModeHouseView' : 'TS:TestModeFullMap');
    this.view.setAttribute('aria-pressed', String(fullMap));
  }

  setHidden(hidden: boolean): void {
    this.root.hidden = hidden;
  }

  dispose(): void {
    this.parent.ownerDocument.removeEventListener('keydown', this.onKeyDown, true);
    this.root.remove();
  }
}
