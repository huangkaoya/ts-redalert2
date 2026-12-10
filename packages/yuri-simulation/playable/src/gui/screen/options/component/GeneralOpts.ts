import * as React from 'react';
import { Slider } from '../../../component/Slider';
import { SCROLL_BASE_FACTOR, GeneralOptions } from '../GeneralOptions';
import { Select } from '../../../component/Select';
import { Option } from '../../../component/Option';
import { FlyerHelperMode } from '../../../../engine/renderable/entity/unit/FlyerHelperMode';
import { ModelQuality } from '../../../../engine/renderable/entity/unit/ModelQuality';
import { ShadowQuality } from '../../../../engine/renderable/entity/unit/ShadowQuality';
import { Image } from '../../../component/Image';
import { ResolutionSelect } from './Resolution';
import type { BattleResourceMode } from '../BattleResourceMode';
import { VJOY_ENABLED_PREF_KEY } from '../../game/component/hud/VirtualJoystickLite';
import {
  MOBILE_SHORTCUT_BAR_MODE_PREF_KEY,
  normalizeMobileShortcutBarMode,
} from '../../game/component/hud/MobileHudLayout';
const s = React;
const a = { Slider };
const n = { SCROLL_BASE_FACTOR };
const o = { Select };
const l = { Option };
const c = { FlyerHelperMode };
const h = { ModelQuality };
const u = { ShadowQuality };
const d = { Image };
const g = { ResolutionSelect };

interface GeneralOptsLocalPrefs {
  getItem?(key: string): string | null | undefined;
  setItem?(key: string, value: string): unknown;
}

interface GeneralOptsFullScreen {
  isFullScreen(): boolean;
}

export interface GeneralOptsProps {
  strings: StringLookup;
  options: InstanceType<typeof GeneralOptions>;
  fullScreen: GeneralOptsFullScreen;
  inGame: boolean;
  localPrefs?: GeneralOptsLocalPrefs;
}

let __export_GeneralOpts: (props: GeneralOptsProps) => React.ReactElement;
function isMobileLikeDevice() {
  try {
    return (
      !!window.matchMedia?.('(pointer: coarse)')?.matches ||
      (navigator.maxTouchPoints ?? 0) > 0 ||
      'ontouchstart' in window
    );
  } catch (_error) {
    return !1;
  }
}
function getJoystickEnabled(e: GeneralOptsLocalPrefs | undefined): boolean {
  var t = e?.getItem?.(VJOY_ENABLED_PREF_KEY);
  if ('0' === t) return !1;
  if ('1' === t) return !0;
  return isMobileLikeDevice();
}
function getShortcutBarMode(e: GeneralOptsLocalPrefs | undefined) {
  return normalizeMobileShortcutBarMode(e?.getItem?.(MOBILE_SHORTCUT_BAR_MODE_PREF_KEY));
}
const p = new Map<number, string>([
  [1, 'TXT_SLOWEST'],
  [2, 'TXT_SLOWER'],
  [3, 'TXT_SLOW'],
  [4, 'TXT_MEDIUM'],
  [5, 'TXT_FAST'],
  [6, 'TXT_FASTER'],
  [7, 'TXT_FASTEST'],
]);
__export_GeneralOpts = ({ strings: t, options: i, fullScreen: e, inGame: r, localPrefs: m }: GeneralOptsProps) =>
    s.createElement(
      'div',
      {
        className: 'opts general-opts',
      },
      s.createElement(
        'fieldset',
        null,
        s.createElement('legend', null, t.get('TS:GameplayOpts')),
        s.createElement(
          'div',
          {
            className: 'slider-item',
          },
          s.createElement(
            'span',
            {
              className: 'label',
            },
            t.get('GUI:ScrollRate'),
          ),
          s.createElement(a.Slider, {
            min: 1,
            max: 7,
            value: '' + Math.floor(i.scrollRate.value / n.SCROLL_BASE_FACTOR),
            getLabel: (e) => t.get(p.get(Number(e))!),
            onChange: (e) => (i.scrollRate.value = Number(e.target.value) * n.SCROLL_BASE_FACTOR),
          }),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': t.get('STT:MouseAccel'),
          },
          s.createElement(
            'label',
            null,
            s.createElement(
              'span',
              {
                className: 'label',
              },
              t.get('TS:MouseAccel'),
            ),
            s.createElement(
              o.Select,
              {
                initialValue: '' + Number(i.mouseAcceleration.value),
                onSelect: (e) => (i.mouseAcceleration.value = Boolean(Number(e))),
              },
              s.createElement(l.Option, {
                value: '1',
                label: t.get('TXT_ON'),
              }),
              s.createElement(l.Option, {
                value: '0',
                label: t.get('TXT_OFF'),
              }),
            ),
            s.createElement(
              'span',
              {
                className: 'info',
                title: t.get('TS:MouseAccelHint'),
              },
              s.createElement(d.Image, {
                src: 'info.png',
              }),
            ),
          ),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': t.get('STT:AttackMoveButton'),
          },
          s.createElement(
            'label',
            null,
            s.createElement(
              'span',
              {
                className: 'label',
              },
              t.get('TS:AttackMoveButton'),
            ),
            s.createElement(
              o.Select,
              {
                initialValue: '' + Number(i.rightClickMove.value),
                onSelect: (e) => (i.rightClickMove.value = Boolean(Number(e))),
              },
              s.createElement(l.Option, {
                value: '0',
                label: t.get('TS:AttackMoveButtonLeft'),
              }),
              s.createElement(l.Option, {
                value: '1',
                label: t.get('TS:AttackMoveButtonRight'),
              }),
            ),
          ),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': t.get('STT:RightClickScroll'),
          },
          s.createElement(
            'label',
            null,
            s.createElement(
              'span',
              {
                className: 'label',
              },
              t.get('TS:RightClickScroll'),
            ),
            s.createElement(
              o.Select,
              {
                initialValue: '' + Number(i.rightClickScroll.value),
                onSelect: (e) => (i.rightClickScroll.value = Boolean(Number(e))),
              },
              s.createElement(l.Option, {
                value: '1',
                label: t.get('TXT_ON'),
              }),
              s.createElement(l.Option, {
                value: '0',
                label: t.get('TXT_OFF'),
              }),
            ),
          ),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': t.get('STT:FlyerLabel'),
          },
          s.createElement(
            'span',
            {
              className: 'label',
            },
            t.get('TS:FlyerLabel'),
          ),
          s.createElement(
            o.Select,
            {
              initialValue: '' + i.flyerHelper.value,
              onSelect: (e) => (i.flyerHelper.value = Number(e)),
            },
            s.createElement(l.Option, {
              value: '' + c.FlyerHelperMode.Always,
              label: t.get('TS:FlyerAlways'),
            }),
            s.createElement(l.Option, {
              value: '' + c.FlyerHelperMode.Selected,
              label: t.get('TS:FlyerSelected'),
            }),
            s.createElement(l.Option, {
              value: '' + c.FlyerHelperMode.Never,
              label: t.get('TS:FlyerNever'),
            }),
          ),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': t.get('STT:IGGameOptCBoxHidden'),
          },
          s.createElement(
            'label',
            null,
            s.createElement(
              'span',
              {
                className: 'label',
              },
              t.get('GUI:ShowHidden'),
            ),
            s.createElement('input', {
              type: 'checkbox',
              defaultChecked: i.hiddenObjects.value,
              onChange: (e) => (i.hiddenObjects.value = e.target.checked),
            }),
          ),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': t.get('STT:IGGameOptCBoxTargetLines'),
          },
          s.createElement(
            'label',
            null,
            s.createElement(
              'span',
              {
                className: 'label',
              },
              t.get('GUI:TargetLines'),
            ),
          s.createElement('input', {
            type: 'checkbox',
            defaultChecked: i.targetLines.value,
            onChange: (e) => (i.targetLines.value = e.target.checked),
          }),
        ),
      ),
      s.createElement(
        'div',
        {
          className: 'item',
          'data-r-tooltip': '开启或关闭摇杆',
        },
        s.createElement(
          'label',
          null,
          s.createElement(
            'span',
            {
              className: 'label',
            },
            '摇杆',
          ),
          s.createElement('input', {
            type: 'checkbox',
            defaultChecked: getJoystickEnabled(m),
            onChange: (e) => {
              var t = !!e.target.checked;
              (m?.setItem?.(VJOY_ENABLED_PREF_KEY, t ? '1' : '0'),
                t && window.__ra2webVirtualJoystickLiteMountActiveGame?.(),
                window.__ra2webVirtualJoystickLite?.setEnabled?.(t, !1));
            },
          }),
        ),
      ),
      s.createElement(
        'div',
        {
          className: 'item',
          'data-r-tooltip': '切换移动端快捷栏位置',
        },
        s.createElement(
          'label',
          null,
          s.createElement(
            'span',
            {
              className: 'label',
            },
            '快捷栏',
          ),
          s.createElement(
            o.Select,
            {
              initialValue: getShortcutBarMode(m),
              onSelect: (e) => m?.setItem?.(MOBILE_SHORTCUT_BAR_MODE_PREF_KEY, normalizeMobileShortcutBarMode(e)),
            },
            s.createElement(l.Option, {
              value: 'bottom',
              label: '底部',
            }),
            s.createElement(l.Option, {
              value: 'side',
              label: '左侧',
            }),
          ),
        ),
      ),
      ),
      s.createElement(
        'fieldset',
        null,
        s.createElement('legend', null, t.get('TS:GfxOpts')),
        s.createElement(
          'div',
          {
            className: 'item',
          },
          s.createElement(
            'span',
            {
              className: 'label',
            },
            t.get('TS:Resolution'),
          ),
          s.createElement(g.ResolutionSelect, {
            resolution: i.graphics.resolution,
            fullScreen: e,
            strings: t,
          }),
          s.createElement(
            'span',
            {
              className: 'info',
              title: t.get('TS:ResolutionHint'),
            },
            s.createElement(d.Image, {
              src: 'info.png',
            }),
          ),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': t.get('STT:GfxModels'),
          },
          s.createElement(
            'span',
            {
              className: 'label',
            },
            t.get('TS:GfxModels'),
          ),
          s.createElement(
            o.Select,
            {
              disabled: r,
              initialValue: '' + i.graphics.models.value,
              onSelect: (e) => (i.graphics.models.value = Number(e)),
            },
            s.createElement(l.Option, {
              value: '' + h.ModelQuality.High,
              label: t.get('TS:GfxQualityHigh'),
            }),
            s.createElement(l.Option, {
              value: '' + h.ModelQuality.Low,
              label: t.get('TS:GfxQualityLow'),
            }),
          ),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': t.get('STT:GfxShadows'),
          },
          s.createElement(
            'span',
            {
              className: 'label',
            },
            t.get('TS:GfxShadows'),
          ),
          s.createElement(
            o.Select,
            {
              initialValue: '' + i.graphics.shadows.value,
              onSelect: (e) => (i.graphics.shadows.value = Number(e)),
            },
            s.createElement(l.Option, {
              value: '' + u.ShadowQuality.High,
              label: t.get('TS:GfxQualityHigh'),
            }),
            s.createElement(l.Option, {
              value: '' + u.ShadowQuality.Medium,
              label: t.get('TS:GfxQualityMed'),
            }),
            s.createElement(l.Option, {
              value: '' + u.ShadowQuality.Low,
              label: t.get('TS:GfxQualityLow'),
            }),
            s.createElement(l.Option, {
              value: '' + u.ShadowQuality.Off,
              label: t.get('TS:GfxQualityOff'),
            }),
          ),
        ),
      ),
      s.createElement(
        'fieldset',
        { className: 'memory-stability-options' },
        s.createElement('legend', null, '内存与稳定性'),
        s.createElement('p', { className: 'memory-options-note' }, '手机和平板默认使用标准资源模式，仅开启寻路内存优化。桌面默认使用标准资源模式，寻路内存优化关闭。仅可在主菜单修改，下次进入战斗生效。'),
        s.createElement(
          'div',
          {
            className: 'item memory-mode-row',
            'data-r-tooltip': '标准：完整加载原始资源。节省内存：保留原始美术，按需加载视野内的地形、单位和特效，拖动时可能渐进显示；同时限制渲染分辨率和阴影缓存。极简画面：在节省内存的基础上使用简化图形，进一步减少占用。',
          },
          s.createElement('span', { className: 'label' }, '资源模式'),
          s.createElement(
            o.Select<BattleResourceMode>,
            {
              className: 'resource-mode-select',
              disabled: r,
              initialValue: i.getResourceMode(),
              onSelect: (mode: BattleResourceMode) => {
                if (!r) i.setResourceMode(mode);
              },
            },
            s.createElement(l.Option<BattleResourceMode>, { value: 'standard', label: '标准' }),
            s.createElement(l.Option<BattleResourceMode>, { value: 'streaming', label: '节省内存（实验）' }),
            s.createElement(l.Option<BattleResourceMode>, { value: 'minimal', label: '极简画面' }),
          ),
        ),
        s.createElement(
          'div',
          {
            className: 'item',
            'data-r-tooltip': '减少寻路数据的内存占用，保留全地图寻路与原有行为。独立于资源模式，下次进入战斗生效。',
          },
          s.createElement(
            'label',
            null,
            s.createElement('span', { className: 'label' }, '寻路内存优化（实验）'),
            s.createElement('input', {
              type: 'checkbox',
              'data-compact-pathfinding': '',
              'aria-label': '寻路内存优化（实验）',
              disabled: r,
              defaultChecked: i.compactPathfinding.value,
              onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                if (!r) i.compactPathfinding.value = event.target.checked;
              },
            }),
          ),
        ),
      ),
    );
export { __export_GeneralOpts as GeneralOpts };
