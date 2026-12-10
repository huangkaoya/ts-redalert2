export interface ScreenRoute<ScreenKey = unknown, Params = unknown> {
  screenType: ScreenKey;
  params: Params | undefined;
}
