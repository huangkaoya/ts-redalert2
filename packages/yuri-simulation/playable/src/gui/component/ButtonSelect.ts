import classNames from 'classnames';
import React, { useEffect, useRef, useState } from 'react';
import type { OptionProps } from './Option';

export interface ButtonSelectProps<Value> {
  initialValue: Value;
  disabled?: boolean;
  tooltip?: string;
  className?: string;
  onSelect(value: Value): void;
  labelStyle?: (value: Value) => React.CSSProperties | undefined;
  children?: React.ReactNode;
}

type ButtonSelectOptionProps<Value> = OptionProps<Value> & { value: Value };

let __export_ButtonSelect: <Value>(props: ButtonSelectProps<Value>) => React.ReactElement;
__export_ButtonSelect = <Value,>({
  initialValue: e,
  disabled: r,
  tooltip: t,
  className: i,
  onSelect: s,
  labelStyle: a,
  children: n,
}: ButtonSelectProps<Value>) => {
  let [o, l] = useState<Value>(() => e),
    [c, h] = useState<Value | undefined>(() => e);
  var u = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    o !== e && (l(e), h(e));
  }, [e]);
  return (
    useEffect(() => {
      h(o);
    }, []),
    React.createElement(
      'div',
      {
        className: classNames(
          'button-select',
          {
            disabled: r,
          },
          i,
        ),
        'data-r-tooltip': t,
        ref: u,
      },
      React.Children.map(n, (e) => {
        if (!e) return null;
        const option = e as React.ReactElement<ButtonSelectOptionProps<Value>>,
          t = option.props.value,
          i = option.props.disabled;
        return React.createElement(
          'div',
          {
            onMouseEnter: () => !i && h(t),
            onMouseLeave: () => c === t && h(void 0),
          },
          React.cloneElement(option, {
            selected: t === o || t === c,
            disabled: i || r,
            labelStyle: a?.(t),
            onClick: () => {
              var e;
              ((e = t), l(e), h(e), s(e));
            },
          }),
        );
      }),
    )
  );
};
export { __export_ButtonSelect as ButtonSelect };
