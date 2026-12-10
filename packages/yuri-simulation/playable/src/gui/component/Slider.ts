import React, { useEffect, useState } from 'react';

export interface SliderProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value'> {
  'data-r-tooltip'?: string;
  value: string;
  getLabel?: (value: string) => React.ReactNode;
}

let __export_Slider: (props: SliderProps) => React.ReactElement;
__export_Slider = ({ getLabel: e, ...t }) => {
  let [i, r] = useState<string>(() => t.value);
  useEffect(() => {
    i !== t.value && r(t.value);
  }, [t.value]);
  return React.createElement(
    'div',
    {
      style: {
        display: 'inline-block',
        verticalAlign: 'middle',
      },
    },
    React.createElement('input', {
      type: 'range',
      ...t,
      value: i,
      onChange: (e) => {
        (r(e.target.value), t.onChange?.(e));
      },
    }),
    React.createElement('input', {
      type: 'text',
      disabled: !0,
      readOnly: !0,
      value: e?.(i) ?? i,
    }),
  );
};
export { __export_Slider as Slider };
