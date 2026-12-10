import React from 'react';
import { PlayerRankType } from '../../../../../network/ladder/PlayerRankType';
import { formatDisplayNickname } from '../../../../../util/nicknameCodec';
import { Image } from '../../../../component/Image';

export interface RankIndicatorPlayer {
  name: string;
  displayName?: string;
  rankType?: PlayerRankType;
}

export interface RankIndicatorProps {
  playerProfile: RankIndicatorPlayer | undefined;
  strings: StringLookup;
}

const o = new Map<PlayerRankType, string>()
  .set(PlayerRankType.Private, 'private')
  .set(PlayerRankType.Corporal, 'corporal')
  .set(PlayerRankType.Sergeant, 'sergeant')
  .set(PlayerRankType.Lieutenant, 'lieutena')
  .set(PlayerRankType.Major, 'major')
  .set(PlayerRankType.Colonel, 'colonel')
  .set(PlayerRankType.BrigGeneral, 'briggenr')
  .set(PlayerRankType.General, 'general')
  .set(PlayerRankType.FiveStarGeneral, 'stargen')
  .set(PlayerRankType.CommanderInChief, 'comchief');

let __export_RANK_LABELS: Map<PlayerRankType, string>;
let __export_RankIndicator: (props: RankIndicatorProps) => React.ReactElement;
__export_RANK_LABELS = new Map<PlayerRankType, string>()
  .set(PlayerRankType.Private, 'GUI:RankPrivate')
  .set(PlayerRankType.Corporal, 'GUI:RankCorporal')
  .set(PlayerRankType.Sergeant, 'GUI:RankSergeant')
  .set(PlayerRankType.Lieutenant, 'GUI:RankLieutenant')
  .set(PlayerRankType.Major, 'GUI:RankMajor')
  .set(PlayerRankType.Colonel, 'GUI:RankColonel')
  .set(PlayerRankType.BrigGeneral, 'GUI:RankBrigGeneral')
  .set(PlayerRankType.General, 'GUI:RankGeneral')
  .set(PlayerRankType.FiveStarGeneral, 'GUI:RankFiveStar')
  .set(PlayerRankType.CommanderInChief, 'GUI:RankCmdInChief');
__export_RankIndicator = ({ playerProfile: e, strings: t }) => {
  var i = e?.rankType ?? PlayerRankType.None,
    displayName = e ? (e.displayName || formatDisplayNickname(e.name)) : void 0,
    r = e
      ? i !== PlayerRankType.None
        ? displayName + ' : ' + t.get(__export_RANK_LABELS.get(i)!)
        : displayName + ' : ' + t.get('TXT_UNRANKED')
      : void 0;
  return React.createElement(
    'div',
    {
      className: 'rank-indicator',
      'data-r-tooltip': r,
    },
    i !== PlayerRankType.None
      ? React.createElement(Image, {
          src: o.get(i) + '.pcx',
        })
      : null,
  );
};
export { __export_RANK_LABELS as RANK_LABELS, __export_RankIndicator as RankIndicator };
