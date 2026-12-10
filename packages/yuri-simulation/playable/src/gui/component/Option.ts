import classNames from 'classnames';
import React from 'react';

export interface OptionProps<Value = unknown> {
  value?: Value;
  selected?: boolean;
  disabled?: boolean;
  label: React.ReactNode;
  style?: React.CSSProperties;
  labelStyle?: React.CSSProperties;
  className?: string;
  tooltip?: string;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
}

let __export_Option: <Value>(props: OptionProps<Value>) => React.ReactElement;
__export_Option = <Value,>({
  selected: e,
  disabled: t,
  label: i,
  style: r,
  labelStyle: s,
  className: a,
  tooltip: n,
  onClick: o,
}: OptionProps<Value>) =>
  React.createElement(
    'div',
    {
      className: classNames(
        'option',
        {
          selected: e,
          disabled: t,
        },
        a,
      ),
      style: r,
      onClick: t ? void 0 : o,
      'data-r-tooltip': n,
    },
    React.createElement(
      'div',
      {
        style: s,
      },
      i,
    ),
  );
export { __export_Option as Option };
