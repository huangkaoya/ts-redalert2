import type { ValueRef } from '../util/ValueRef';

type DevToolsCommand = () => unknown;
type DevToolsNamespace = Record<string, unknown>;

let __export_DevToolsApi: typeof i;
class i {
  static cmdHandlers = new Map<string, DevToolsCommand>();
  static runtimeVars = new Map<string, ValueRef<unknown>>();

  static getPublicNamespace(): DevToolsNamespace {
    return (window.r = window.r || (Object.create(null) as DevToolsNamespace));
  }

  static registerCommand(name: string, handler: DevToolsCommand): void {
    const namespace = this.getPublicNamespace();
    namespace[name]
      ? console.error(`Command ${name} is already registered`)
      : (this.cmdHandlers.set(name, handler),
        Object.defineProperty(namespace, name, {
          configurable: !0,
          get: () => this.cmdHandlers.get(name)!(),
        }));
  }

  static unregisterCommand(name: string): void {
    if (this.cmdHandlers.has(name)) {
      this.cmdHandlers.delete(name);
      const namespace = this.getPublicNamespace();
      delete namespace[name];
    } else console.error(`Command ${name} is not registered`);
  }

  static registerVar<Value>(name: string, variable: ValueRef<Value>): void {
    const namespace = this.getPublicNamespace();
    namespace[name]
      ? console.error(`Runtime variable ${name} is already registered`)
      : (this.runtimeVars.set(name, variable as ValueRef<unknown>),
        Object.defineProperty(namespace, name, {
          configurable: !0,
          get: () => this.runtimeVars.get(name)!.value,
          set: (value: unknown) => {
            this.runtimeVars.get(name)!.value = value;
          },
        }));
  }

  static unregisterVar(name: string): void {
    if (this.runtimeVars.has(name)) {
      this.runtimeVars.delete(name);
      const namespace = this.getPublicNamespace();
      delete namespace[name];
    } else console.error(`Runtime variable ${name} is not registered`);
  }

  static listVars(): IterableIterator<string> {
    return this.runtimeVars.keys();
  }

  static listCommands(): IterableIterator<string> {
    return this.cmdHandlers.keys();
  }
}
__export_DevToolsApi = i;
export { __export_DevToolsApi as DevToolsApi };
