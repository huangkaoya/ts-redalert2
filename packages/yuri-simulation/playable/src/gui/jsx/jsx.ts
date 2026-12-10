import type {
  JsxElement,
  JsxElementType,
  JsxComponent,
  JsxComponentConstructor,
  JsxIntrinsicRenderers,
  JsxProps,
  JsxRef,
  JsxRenderable,
  JsxUiObject,
} from './JsxTypes';

/**
 * Infer each component's actual constructor props. The never[] constraint accepts
 * typed constructors without requiring them to accept every possible object.
 */
type JsxTypedComponentConstructor = abstract new (...args: never[]) => JsxComponent;
type JsxCtorProps<Component extends JsxTypedComponentConstructor> = ConstructorParameters<Component>[0];
type JsxComponentAttributes<Component extends JsxTypedComponentConstructor> = Omit<
  Extract<JsxCtorProps<Component>, object>,
  'ref'
> & {
  ref?: JsxRef<InstanceType<Component>>;
};

export type JsxFactory = {
  <Component extends JsxTypedComponentConstructor>(
    type: Component,
    props: JsxComponentAttributes<Component> | null | undefined,
    ...children: JsxRenderable[]
  ): JsxElement;
  (type: string, props: JsxProps | null | undefined, ...children: JsxRenderable[]): JsxElement;
  /** Variables typed as `JsxElementType` (string | ctor). */
  (type: JsxElementType, props: JsxProps | null | undefined, ...children: JsxRenderable[]): JsxElement;
};

function isJsxElement(value: JsxRenderable): value is JsxElement {
  return (
    null != value &&
    !Array.isArray(value) &&
    typeof value === 'object' &&
    'isJsxElement' in value &&
    (value as JsxElement).isJsxElement === true
  );
}

let __export_createRef: <Target = unknown>() => { current: Target | undefined };
let __export_jsx: JsxFactory;
let __export_renderJsx: (element: JsxRenderable, renderers: JsxIntrinsicRenderers) => JsxUiObject[];
__export_createRef = function <Target = unknown>(): { current: Target | undefined } {
  return {
    current: void 0,
  };
};
__export_jsx = function (e: JsxElementType, t: JsxProps | null | undefined, ...i: JsxRenderable[]): JsxElement {
  let { ref: r, ...s } = (t = t || {});
  return {
    isJsxElement: !0,
    type: e,
    props: {
      ...s,
      children: 1 < i.length ? i : i[0],
    },
    ref: r as JsxRef,
  };
};
__export_renderJsx = function r(e, s): JsxUiObject[] {
  let a: JsxUiObject | null | undefined, n: JsxRenderable, o: unknown;
  return (e = Array.isArray(e) ? e : [e])
    .map((i) => {
      if (!isJsxElement(i)) return [];
      if ('string' == typeof i.type) {
        if (((n = i.props.children), 'fragment' === i.type)) a = void 0;
        else {
          let e = s[i.type];
          if (!e) throw new Error(`No renderer defined for intrinsic JSX element "${i.type}"`);
          const t = e({
            ref: i.ref as JsxProps['ref'],
            ...i.props,
          });
          ((a = t.obj), a && (o = a), t.children && (n = t.children));
        }
      } else {
        const Component: JsxComponentConstructor = i.type;
        let t = new Component(i.props);
        ((a = t.getUiObject()),
          (n = t.defineChildren?.() || i.props.children),
          t.onRender && a.onFrame.subscribeOnce((e) => t.onRender!(e)),
          t.onFrame && a.onFrame.subscribe((e) => t.onFrame!(e)),
          t.onDispose && a.onDispose.subscribe(() => t.onDispose!()),
          (o = t));
      }
      const t = n ? (Array.isArray(n) ? n : [n]).map((e) => r(e, s)).reduce((e, t) => [...e, ...t], []) : [];
      return (
        a && a.add(...t),
        o && i.ref && ('function' == typeof i.ref ? i.ref(o) : (i.ref.current = o)),
        a ? [a] : null !== a ? t : []
      );
    })
    .reduce((e, t) => [...e, ...t], []);
};
export { __export_createRef as createRef, __export_jsx as jsx, __export_renderJsx as renderJsx };
