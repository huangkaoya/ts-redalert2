export type RouteController = (params: string[]) => void | Promise<void>;

type RouteEntry = {
  controller: RouteController;
};

export class Routing {
  private readonly routes: Record<string, RouteEntry> = {};
  private pendingRoute = Promise.resolve();
  private listening = false;
  private destroyed = false;
  private readonly handleHashChange = (): void => {
    void this.router().catch(error => console.error('Could not load route', error));
  };

  addRoute(path: string, controller: RouteController): void {
    this.routes[path] = { controller };
  }

  init(): Promise<void> {
    if (this.listening || this.destroyed) return this.pendingRoute;
    this.listening = true;
    window.addEventListener('hashchange', this.handleHashChange);
    return this.router();
  }

  async destroy(): Promise<void> {
    this.destroyed = true;
    if (this.listening) window.removeEventListener('hashchange', this.handleHashChange);
    this.listening = false;
    await this.pendingRoute;
  }

  router(): Promise<void> {
    const hash = location.hash;
    const navigation = this.pendingRoute.then(() => this.applyRoute(hash));
    this.pendingRoute = navigation.catch(() => undefined);
    return navigation;
  }

  private async applyRoute(hash: string): Promise<void> {
    if (this.destroyed) return;
    const route = hash.slice(1) || '/';
    if (route.match(/^\//)) {
      const [, path, ...params] = route.split('/');
      const wildcard = this.routes['*'];
      if (wildcard) await wildcard.controller(params);
      if (!this.destroyed) await this.routes['/' + path]?.controller(params);
    }
  }
}
