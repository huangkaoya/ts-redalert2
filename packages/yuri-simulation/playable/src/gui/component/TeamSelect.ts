import React from 'react';
import { Select } from './Select';
import { Option } from './Option';
import { NO_TEAM_ID } from '../../game/gameopts/constants';

let __export_formatTeamId: typeof u;
let __export_TeamSelect: (props: TeamSelectProps) => React.ReactElement;
const u = (e: number): string => String.fromCharCode('A'.charCodeAt(0) + e);

export interface TeamSelectProps {
  teamId: number;
  required: boolean;
  disabled?: boolean;
  maxTeams: number;
  onSelect?: (teamId: number) => void;
  strings: StringLookup;
}

__export_formatTeamId = u;
__export_TeamSelect = ({ teamId: e, required: t, disabled: i, maxTeams: r, onSelect: s, strings: a }) => {
    let n = new Array(r).fill(0).map((e, t) => t);
    return React.createElement(
      Select,
      {
        className: 'player-team-select',
        initialValue: '' + e,
        disabled: i,
        tooltip: a.get('STT:HostComboTeam'),
        onSelect: (e) => {
          s?.(Number(e));
        },
      },
      !t &&
        React.createElement(Option, {
          value: '' + NO_TEAM_ID,
          label: a.get('GUI:NoneAsSymbols'),
        }),
      n.map((e) =>
        React.createElement(Option, {
          key: e,
          value: '' + e,
          label: u(e),
        }),
      ),
    );
  };
export { __export_formatTeamId as formatTeamId, __export_TeamSelect as TeamSelect };
