import classNames from 'classnames';
import React, { useEffect, useRef, useState } from 'react';
import { contains } from '../../util/dom';
import type { OptionProps } from './Option';

export interface SelectProps<Value> {
  initialValue: Value;
  disabled?: boolean;
  tooltip?: string;
  className?: string;
  onSelect?: (value: Value) => void;
  labelStyle?: (value: Value) => React.CSSProperties | undefined;
  children?: React.ReactNode;
}

type SelectOptionProps<Value> = OptionProps<Value> & { value: Value };

let __export_Select: <Value>(props: SelectProps<Value>) => React.ReactElement | null;
__export_Select = <Value,>({
  initialValue: e,
  disabled: t,
  tooltip: i,
  className: r,
  onSelect: s,
  labelStyle: a,
  children: n,
}: SelectProps<Value>) => {
  let [o, l] = useState<Value>(() => e),
    [c, h] = useState<Value>(() => e),
    [u, d] = useState(!1),
    g = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    o !== e && (l(e), h(o));
  }, [e]);
  useEffect(() => {
    if (u) {
      h(o);
      const e = (e: MouseEvent) => {
        contains(g.current!, e.target as Element | null) || d(!1);
      };
      return (
        document.addEventListener('click', e),
        () => {
          document.removeEventListener('click', e);
        }
      );
    }
  }, [u]);
  const p = React.Children.toArray(n).find((e) => (e as React.ReactElement<SelectOptionProps<Value>>).props.value === o) as React.ReactElement<SelectOptionProps<Value>> | undefined;
  return React.createElement(
    'div',
    {
      style: {
        display: 'inline-block',
        verticalAlign: 'middle',
      },
      className: r,
    },
    React.createElement(
      'div',
      {
        className: classNames('select', {
          disabled: t,
        }),
        'data-r-tooltip': i,
        ref: g,
      },
      React.createElement(
        'div',
        {
          className: 'select-value',
          onClick: () => !t && d(!u),
        },
        React.createElement(
          'div',
          {
            style: a?.(o),
          },
          p ? p.props.label : '',
        ),
      ),
      u &&
        React.createElement(
          'div',
          {
            className: 'select-layer',
          },
          React.Children.map(n, (e) => {
            if (!e) return null;
            const option = e as React.ReactElement<SelectOptionProps<Value>>,
              t = option.props.value,
              i = option.props.disabled;
            return React.createElement(
              'div',
              {
                onMouseEnter: () => !i && h(t),
              },
              React.cloneElement(option, {
                selected: t === c,
                labelStyle: a?.(t),
                onClick: () => {
                  var e;
                  ((e = t), l(e), h(e), s?.(e), d(!1));
                },
              }),
            );
          }),
        ),
    ),
  );
};
export { __export_Select as Select };
