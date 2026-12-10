import { type ScreenRoute } from './ScreenRoute';

let __export_RootRoute: typeof i;
class i<ScreenType, Params = undefined> implements ScreenRoute<ScreenType, Params> {
  screenType: ScreenType;
  params: Params | undefined;

  constructor(...args: [ScreenType, Params?]) {
    const [screenType, params] = args;
    ((this.screenType = screenType), (this.params = params));
  }
}
__export_RootRoute = i;
export { __export_RootRoute as RootRoute };
