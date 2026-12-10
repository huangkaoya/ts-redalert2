import { type ScreenRoute } from '../ScreenRoute';

let __export_MainMenuRoute: typeof i;
class i<ScreenType, Params = undefined> implements ScreenRoute<ScreenType, Params> {
  screenType: ScreenType;
  params: Params | undefined;

  constructor(...args: [ScreenType, Params?]) {
    const [screenType, params] = args;
    ((this.screenType = screenType), (this.params = params));
  }
}
__export_MainMenuRoute = i;
export { __export_MainMenuRoute as MainMenuRoute };
