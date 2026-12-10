type FullscreenApiNames = {
  enabled: string;
  element: string;
  request: string;
  exit: string;
  events: { change: string; error: string };
};

const standards: FullscreenApiNames = {
  enabled: 'fullscreenEnabled',
  element: 'fullscreenElement',
  request: 'requestFullscreen',
  exit: 'exitFullscreen',
  events: { change: 'fullscreenchange', error: 'fullscreenerror' },
};

const prefixes: FullscreenApiNames[] = [
  {
    enabled: 'webkitFullscreenEnabled',
    element: 'webkitCurrentFullScreenElement',
    request: 'webkitRequestFullscreen',
    exit: 'webkitExitFullscreen',
    events: { change: 'webkitfullscreenchange', error: 'webkitfullscreenerror' },
  },
  {
    enabled: 'mozFullScreenEnabled',
    element: 'mozFullScreenElement',
    request: 'mozRequestFullScreen',
    exit: 'mozCancelFullScreen',
    events: { change: 'mozfullscreenchange', error: 'mozfullscreenerror' },
  },
  {
    enabled: 'msFullscreenEnabled',
    element: 'msFullscreenElement',
    request: 'msRequestFullscreen',
    exit: 'msExitFullscreen',
    events: { change: 'MSFullscreenChange', error: 'MSFullscreenError' },
  },
];

function callNamedMethod(target: object, key: string, args: object[]): object | undefined {
  const method = Reflect.get(target, key);
  if (typeof method !== 'function') return undefined;
  return method.apply(target, args);
}

function dispatchFullscreenEvent(type: string, target: EventTarget): void {
  const event = document.createEvent('Event');
  event.initEvent(type, true, false);
  target.dispatchEvent(event);
}

if (!(standards.enabled in document)) {
  const vendor = prefixes.find((entry) => entry.enabled in document);
  if (vendor) {
    document.addEventListener(vendor.events.change, (event) => {
      event.stopPropagation();
      event.stopImmediatePropagation();
      Reflect.set(document, standards.enabled, Reflect.get(document, vendor.enabled));
      Reflect.set(document, standards.element, Reflect.get(document, vendor.element));
      dispatchFullscreenEvent(standards.events.change, event.target ?? document);
    });
    document.addEventListener(vendor.events.error, (event) => {
      dispatchFullscreenEvent(standards.events.error, event.target ?? document);
    });
    Reflect.set(document, standards.enabled, Reflect.get(document, vendor.enabled));
    Reflect.set(document, standards.element, Reflect.get(document, vendor.element));
    document.exitFullscreen = function () {
      const result = callNamedMethod(document, vendor.exit, []);
      return result instanceof Promise ? result : Promise.resolve();
    };
    Element.prototype.requestFullscreen = function (...args: object[]) {
      const result = callNamedMethod(this, vendor.request, args);
      return result instanceof Promise ? result : Promise.resolve();
    };
  }
}
