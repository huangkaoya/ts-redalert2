import React from 'react';
import type { PlayerRankType } from '../../../../network/ladder/PlayerRankType';
import { RankIndicator, RANK_LABELS } from '../../mainMenu/lobby/component/RankIndicator';

interface LoadingPlayerRankProps {
  name: string;
  rankType?: PlayerRankType;
  strings: StringLookup;
}

// Optional badge artwork must never remove or interrupt the loading screen.
// Its fixed outer slot remains in place if an image cannot be decoded.
class OptionalRankImage extends React.Component<LoadingPlayerRankProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render(): React.ReactElement | null {
    if (this.state.failed) return null;
    return React.createElement(RankIndicator, {
      playerProfile: { name: this.props.name, rankType: this.props.rankType },
      strings: this.props.strings,
    });
  }
}

export function LoadingPlayerRank(props: LoadingPlayerRankProps): React.ReactElement {
  const labelKey = props.rankType === undefined ? undefined : RANK_LABELS.get(props.rankType);
  const label = labelKey ? props.strings.get(labelKey) : undefined;
  return React.createElement(
    'span',
    {
      className: 'player-rank',
      title: label,
      'aria-label': label,
      'data-rank-type': props.rankType,
      onErrorCapture: (event: React.SyntheticEvent<HTMLSpanElement>) => {
        const image = event.target as HTMLImageElement;
        if (image.tagName === 'IMG') image.style.visibility = 'hidden';
      },
    },
    labelKey ? React.createElement(OptionalRankImage, { ...props, key: props.rankType }) : null,
  );
}
