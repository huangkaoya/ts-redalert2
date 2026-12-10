import { CommandBarButtonType } from './CommandBarButtonType';

export type CommandBarIni = { getString(key: string): string | undefined };

let __export_CommandBarButtonList: typeof i;
class i {
  buttons: CommandBarButtonType[];

  constructor() {
    this.buttons = [];
  }
  fromIni(ini: CommandBarIni): this {
    var t,
      buttonNames = (ini.getString('ButtonList') || void 0)?.split(',') ?? [];
    let buttons: CommandBarButtonType[] = [],
      knownButtonNames = new Set(Object.keys(CommandBarButtonType).filter((name) => 'string' == typeof name));
    for (t of buttonNames)
      'x' === t
        ? buttons.push(CommandBarButtonType.Separator)
        : knownButtonNames.has(t)
          ? buttons.push(CommandBarButtonType[t as keyof typeof CommandBarButtonType] as CommandBarButtonType)
          : console.warn(`Unknown command bar button type "${t}"`);
    return ((this.buttons = buttons), this);
  }
}
__export_CommandBarButtonList = i;
export { __export_CommandBarButtonList as CommandBarButtonList };
