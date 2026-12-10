import React from 'react';
import { Option } from './Option';
import { Select } from './Select';
import { RANDOM_START_POS } from '../../game/gameopts/constants';

export interface StartPosSelectProps {
  startPos: number;
  disabled: boolean;
  availableStartPositions: number[];
  onSelect?: (startPosition: number) => void;
  strings: StringLookup;
}

let __export_StartPosSelect: (props: StartPosSelectProps) => React.ReactElement;
__export_StartPosSelect = ({ startPos, disabled, availableStartPositions, onSelect, strings }) => {
  const startPositions = [...new Set([startPos, ...availableStartPositions]).values()].sort();
  return React.createElement(
    Select,
    {
      className: 'player-start-pos-select',
      initialValue: '' + startPos,
      disabled,
      tooltip: strings.get('STT:HostComboStart'),
      onSelect: (value) => {
        onSelect?.(Number(value));
      },
    },
    startPositions.map((position) =>
      React.createElement(Option, {
        key: position,
        value: '' + position,
        label: position === RANDOM_START_POS ? strings.get('GUI:RandomAsSymbols') : '' + (position + 1),
      }),
    ),
  );
};
export { __export_StartPosSelect as StartPosSelect };
