import type { ShpFile } from '../../../../../data/ShpFile';
import type { AggregatedShp } from '../../../../../engine/renderable/builder/ShpAggregator';
import { UiObject } from '../../../../UiObject';
import { UiComponent } from '../../../../jsx/UiComponent';
import { jsx } from '../../../../jsx/jsx';
import type { JsxRenderable } from '../../../../jsx/JsxTypes';
import { SidebarTab } from './viewmodel/SidebarTab';

interface SidebarTabsProps {
  x?: number;
  y?: number;
  aggregatedImageData: AggregatedShp;
  images: ShpFile[];
  palette: unknown;
  tabSpacing: number;
  onTabClick?(tab: SidebarTab): void;
  sidebarModel: {
    tabs: SidebarTab[];
    activeTab: SidebarTab;
  };
  strings: { get(key: string): string };
}

interface SidebarTabSprite {
  setFrame(frame: number): void;
}


let __export_SidebarTabs: typeof s;
class s extends UiComponent<SidebarTabsProps, UiObject> {
  tabObjects: unknown[];
  flashing: boolean;
  lastFlashUpdate: number | undefined;

  constructor(props: SidebarTabsProps) {
    (super(props), (this.tabObjects = []), (this.flashing = !1));
  }
  createUiObject(): UiObject {
    let e = new UiObject(new THREE.Object3D());
    return (e.setPosition(this.props.x || 0, this.props.y || 0), e);
  }
  defineChildren(): JsxRenderable[] {
    let {
        aggregatedImageData: e,
        images: t,
        palette: i,
        tabSpacing: r,
        onTabClick: s,
        sidebarModel: a,
        strings: n,
      } = this.props,
      o: JsxRenderable[] = [];
    for (let c = 0; c < 4; c++) {
      var l = t[c];
      const h = this.props.aggregatedImageData.imageIndexes.get(l);
      if (void 0 === h) throw new Error(`Tab ${c} image not found in aggregated file`);
      o.push(
        jsx('sprite', {
          image: e.file,
          palette: i,
          x: (r + l.width) * c,
          tooltip: n.get('Tip:Tab' + (c + 1)),
          onClick: (e: { button: number }) => {
            var t;
            0 === e.button && ((t = a.tabs[c]).disabled || s?.(t));
          },
          onFrame: (e: number, t: SidebarTabSprite) => this.handleFrame(e, t, a.tabs[c], h),
        }),
      );
    }
    return o;
  }
  handleFrame(e: number, t: SidebarTabSprite, i: SidebarTab, r: number): void {
    (!this.lastFlashUpdate || 250 <= e - this.lastFlashUpdate) &&
      ((this.lastFlashUpdate = e), (this.flashing = !this.flashing));
    let s: number;
    ((s = i.disabled ? 2 : this.props.sidebarModel.activeTab === i ? 1 : 0),
      i.flashing && this.flashing && (s = 3),
      t.setFrame(r + s));
  }
}
__export_SidebarTabs = s;
export { __export_SidebarTabs as SidebarTabs };
