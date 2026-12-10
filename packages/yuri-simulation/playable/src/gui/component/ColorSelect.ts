import classNames from 'classnames';
import React, { useEffect, useState } from 'react';
import { Select } from './Select';
import { Option } from './Option';

export interface ColorSelectProps {
  color: string;
  disabled?: boolean;
  availableColors: string[];
  onSelect?: (color: string) => void;
  strings: StringLookup;
}

let __export_ColorSelect: (props: ColorSelectProps) => React.ReactElement;
__export_ColorSelect = ({ color: e, disabled: t, availableColors: i, onSelect: r, strings: s }) => {
  let [a, n] = useState<string>(() => e);
  useEffect(() => {
    a !== e && n(e);
  }, [e]);
  return React.createElement(
    Select<string>,
    {
      className: classNames('player-color-select', {
        'bg-color': !!a,
      }),
      tooltip: s.get('STT:HostComboColor'),
      initialValue: a || 'random',
      disabled: t,
      labelStyle: (e) => {
        return {
          backgroundColor: 'random' !== e ? e : 'transparent',
        };
      },
      onSelect: (e) => {
        ('random' === e && (e = ''), n(e), r?.(e));
      },
    },
    (t ? [a] : i).map((e) =>
      React.createElement(Option<string>, {
        key: e,
        value: e || 'random',
        label: e ? '' : s.get('GUI:RandomAsSymbols'),
        className: classNames({
          'bg-color': !!e,
        }),
      }),
    ),
  );
};
export { __export_ColorSelect as ColorSelect };
