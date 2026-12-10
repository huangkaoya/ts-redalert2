import type { ObjectDestroyEventPayload } from '../event/ObjectDestroyEvent';
import type { ObjectOwnerChangeEventPayload } from '../event/ObjectOwnerChangeEvent';
import type { ObjectSpawnEventPayload } from '../event/ObjectSpawnEvent';
import type { ObjectUnspawnEventPayload } from '../event/ObjectUnspawnEvent';
import { EventType } from '../event/EventType';

export enum ApiEventType {
  ObjectOwnerChange,
  ObjectSpawn,
  ObjectUnspawn,
  ObjectDestroy,
}

export interface ApiObjectOwnerChangeEvent {
  type: ApiEventType.ObjectOwnerChange;
  prevOwnerName: string;
  newOwnerName: string;
  target: number;
}

export interface ApiObjectSpawnEvent {
  type: ApiEventType.ObjectSpawn;
  target: number;
}

export interface ApiObjectUnspawnEvent {
  type: ApiEventType.ObjectUnspawn;
  target: number;
}

export interface ApiObjectDestroyEvent {
  type: ApiEventType.ObjectDestroy;
  target: number;
  attackerInfo:
    | {
        playerName: string;
        objId: number | undefined;
        weaponName: string | undefined;
      }
    | undefined;
}

export type ApiEvent = ApiObjectOwnerChangeEvent | ApiObjectSpawnEvent | ApiObjectUnspawnEvent | ApiObjectDestroyEvent;

type ApiEventListener = (event: ApiEvent) => void;
type ApiEventDisposer = () => void;
interface EventsApiSource {
  subscribe(listener: (event: unknown) => void): ApiEventDisposer;
}

interface ApiSourceOwner {
  name: string;
}
interface ApiSourceObject {
  id: number;
}
interface ApiSourceObjectWithOwner extends ApiSourceObject {
  owner: ApiSourceOwner;
}
interface ApiSourceDestroyTarget extends ApiSourceObject {
  isProjectile(): boolean;
}
interface ApiSourceAttackerInfo {
  player: ApiSourceOwner;
  obj?: ApiSourceObject;
  weapon?: { rules: { name: string } };
}

let __export_EventsApi: typeof EventsApi;
class EventsApi {
  #eventSource: EventsApiSource;
  #disposers: ApiEventDisposer[];

  constructor(eventSource: EventsApiSource) {
    ((this.#eventSource = eventSource), (this.#disposers = []));
  }

  subscribe(listener: ApiEventListener): ApiEventDisposer;
  subscribe(type: ApiEventType, listener: ApiEventListener): ApiEventDisposer;
  subscribe(typeOrListener: ApiEventType | ApiEventListener, listener?: ApiEventListener): ApiEventDisposer {
    let type: ApiEventType | undefined;
    const resolvedListener = 'function' == typeof typeOrListener ? typeOrListener : ((type = typeOrListener), listener!);
    const disposer = this.#eventSource.subscribe((event) => {
      const apiEvent = this.#toApiEvent(event);
      !apiEvent || (void 0 !== type && type !== apiEvent.type) || resolvedListener(apiEvent);
    });
    return (this.#disposers.push(disposer), disposer);
  }

  dispose(): void {
    for (const disposer of this.#disposers) disposer();
    this.#disposers.length = 0;
  }

  #toApiEvent(event: unknown): ApiEvent | undefined {
    switch ((event as { type: EventType }).type) {
      case EventType.ObjectOwnerChange: {
        const ownerChangeEvent = event as ObjectOwnerChangeEventPayload<ApiSourceObjectWithOwner, ApiSourceOwner>;
        return {
          type: ApiEventType.ObjectOwnerChange,
          prevOwnerName: ownerChangeEvent.prevOwner.name,
          newOwnerName: ownerChangeEvent.target.owner.name,
          target: ownerChangeEvent.target.id,
        };
      }
      case EventType.ObjectSpawn: {
        const objectSpawnEvent = event as ObjectSpawnEventPayload<ApiSourceObject>;
        return {
          type: ApiEventType.ObjectSpawn,
          target: objectSpawnEvent.gameObject.id,
        };
      }
      case EventType.ObjectUnspawn: {
        const objectUnspawnEvent = event as ObjectUnspawnEventPayload<ApiSourceObject>;
        return {
          type: ApiEventType.ObjectUnspawn,
          target: objectUnspawnEvent.gameObject.id,
        };
      }
      case EventType.ObjectDestroy: {
        const objectDestroyEvent = event as ObjectDestroyEventPayload<ApiSourceDestroyTarget, ApiSourceAttackerInfo | undefined>;
        return objectDestroyEvent.target.isProjectile()
          ? void 0
          : {
              type: ApiEventType.ObjectDestroy,
              target: objectDestroyEvent.target.id,
              attackerInfo: objectDestroyEvent.attackerInfo
                ? {
                    playerName: objectDestroyEvent.attackerInfo.player.name,
                    objId: objectDestroyEvent.attackerInfo.obj?.id,
                    weaponName: objectDestroyEvent.attackerInfo.weapon?.rules.name,
                  }
                : void 0,
            };
      }
      default:
        return;
    }
  }
}
__export_EventsApi = EventsApi;
export { __export_EventsApi as EventsApi };
