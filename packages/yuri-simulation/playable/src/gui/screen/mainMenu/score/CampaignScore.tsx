import React, { useEffect, useState } from 'react';
import type {
  CampaignDifficulty,
  CampaignMission,
} from '../../../../game/campaign/CampaignMission';
import { resolveCampaignAssetUrl } from '../../../../game/campaign/CampaignAssetResolver';
import { SideType } from '../../../../game/SideType';
import { formatTimeDuration } from '../../../../util/format';
import type { MainMenuStrings } from '../MainMenuScreenTypes';
import type { ScoreGame, ScoreIniSection, ScorePlayer } from './ScoreTypes';

type CampaignScoreSide = 'allied' | 'soviet';

export interface CampaignScoreProps {
  game: ScoreGame;
  localPlayer: ScorePlayer;
  mission?: CampaignMission;
  strings: MainMenuStrings;
}

export interface CampaignScoreContent {
  elapsedTime: string;
  enemiesDestroyed: number;
  message: string;
  parTime: string;
  title: string;
  underPar: boolean;
}

const difficultyParKeys: Record<CampaignDifficulty, string> = {
  easy: 'ParTimeEasy',
  medium: 'ParTimeMedium',
  hard: 'ParTimeHard',
};

function text(strings: MainMenuStrings, key: string, fallback: string): string {
  const value = strings.get(key);
  return value === key ? fallback : value;
}

function parseTimeDuration(value: string): number {
  const fields = value.split(':').map(Number);
  if (fields.length !== 3 || fields.some((field) => !Number.isFinite(field))) return 0;
  return fields[0] * 3600 + fields[1] * 60 + fields[2];
}

function formatScoreTime(value: number): string {
  const [hours, ...rest] = formatTimeDuration(value).split(':');
  return [hours.padStart(2, '0'), ...rest].join(':');
}

function scoreSideFromPlayer(localPlayer: ScorePlayer, mission?: CampaignMission): CampaignScoreSide {
  if (mission?.side === 'allied' || mission?.side === 'soviet') return mission.side;
  return localPlayer.country?.side === SideType.GDI ? 'allied' : 'soviet';
}

export function resolveCampaignScoreContent(
  game: ScoreGame,
  localPlayer: ScorePlayer,
  mission: CampaignMission | undefined,
  strings: MainMenuStrings,
  ranking: ScoreIniSection | undefined = game.map.mapFile.getSection('Ranking'),
): CampaignScoreContent {
  const difficulty = game.gameOpts.campaignDifficulty ?? 'easy';
  const parTime = ranking?.getString(difficultyParKeys[difficulty], '00:00:00') ?? '00:00:00';
  const elapsedSeconds = Math.max(0, Math.floor(game.currentTime / 1000));
  const parSeconds = parseTimeDuration(parTime);
  const underPar = parSeconds > 0 && elapsedSeconds <= parSeconds;
  const mapTitle = game.gameOpts.mapTitle ?? '';
  const briefing = game.map.mapFile.getSection('Basic')?.getString('Briefing', '') ?? '';
  const fallbackTitleKey = mission?.uiNameKey ?? mapTitle;
  const fallbackMessageKey = mission?.loadMessageKey ?? briefing;
  const fallbackTitle = mission?.sourceName ?? mapTitle;
  const fallbackMessage = mission?.sourceName ?? (briefing || mapTitle);
  const titleKey = ranking?.getString(underPar ? 'UnderParTitle' : 'OverParTitle', fallbackTitleKey) ?? fallbackTitleKey;
  const messageKey = ranking?.getString(underPar ? 'UnderParMessage' : 'OverParMessage', fallbackMessageKey) ?? fallbackMessageKey;

  return {
    elapsedTime: formatScoreTime(elapsedSeconds),
    enemiesDestroyed: localPlayer.getUnitsKilled?.() ?? 0,
    message: text(strings, messageKey, text(strings, fallbackMessageKey, fallbackMessage)),
    parTime,
    title: text(strings, titleKey, text(strings, fallbackTitleKey, fallbackTitle)),
    underPar,
  };
}

function framePath(side: CampaignScoreSide, kind: 'transition' | 'animation', frame: number): string {
  return resolveCampaignAssetUrl(
    `campaign/ui/score/${side}-${kind}/frame-${String(frame).padStart(2, '0')}.png`,
    'image/png',
  );
}

export function CampaignScore({ game, localPlayer, mission, strings }: CampaignScoreProps): React.ReactElement {
  const side: CampaignScoreSide = scoreSideFromPlayer(localPlayer, mission);
  const content = resolveCampaignScoreContent(game, localPlayer, mission, strings);
  const [transitionFrame, setTransitionFrame] = useState(5);
  const [animationFrame, setAnimationFrame] = useState(0);
  const [assembled, setAssembled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let transitionTimer: ReturnType<typeof globalThis.setInterval> | undefined;
    let animationTimer: ReturnType<typeof globalThis.setInterval> | undefined;
    // Keep the Image objects alive for the component lifetime.  Switching the
    // score animation's `src` every 75 ms before the next PNG is decoded can
    // briefly blank the original SHP animation (and makes `img.complete`
    // nondeterministic in browser E2E).  The native SHP already owns every
    // frame in memory, so preload the equivalent PNG sequence before playback.
    const preloadedFrames = [
      ...Array.from({ length: 6 }, (_value, frame) => framePath(side, 'transition', frame)),
      ...Array.from({ length: 44 }, (_value, frame) => framePath(side, 'animation', frame)),
    ].map((src) => {
      const image = new Image();
      image.src = src;
      return image;
    });
    const loadFrames = Promise.all(preloadedFrames.map((image) => {
      if (image.complete && image.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        image.addEventListener('load', () => resolve(), { once: true });
        // The campaign asset integrity test reports a missing frame.  Do not
        // freeze the whole score screen if a response fails at runtime.
        image.addEventListener('error', () => resolve(), { once: true });
      });
    }));

    void loadFrames.then(() => {
      if (cancelled) return;
      if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        setTransitionFrame(0);
        setAnimationFrame(43);
        setAssembled(true);
        return;
      }

      let nextTransitionFrame = 5;
      transitionTimer = globalThis.setInterval(() => {
        nextTransitionFrame -= 1;
        setTransitionFrame(Math.max(0, nextTransitionFrame));
        if (nextTransitionFrame <= 0) {
          globalThis.clearInterval(transitionTimer);
          transitionTimer = undefined;
          setAssembled(true);
        }
      }, 85);
      animationTimer = globalThis.setInterval(
        () => setAnimationFrame((frame) => (frame + 1) % 44),
        75,
      );
    });
    return () => {
      cancelled = true;
      if (transitionTimer !== undefined) globalThis.clearInterval(transitionTimer);
      if (animationTimer !== undefined) globalThis.clearInterval(animationTimer);
    };
  }, [side]);

  return (
    <div
      className={`campaign-score ${side}`}
      data-testid="campaign-score"
      data-layout="ra2-campaign-score-632x568"
      data-side={side}
      data-source-background={side === 'allied' ? 'ASCRBKMD.SHP/ASCORE.PAL' : 'SSCRBKMD.SHP/SSCORE.PAL'}
      data-source-transition={side === 'allied' ? 'ASCRTMD.SHP/ASCORE.PAL' : 'SSCRTMD.SHP/SSCORE.PAL'}
      data-source-animation={side === 'allied' ? 'ASCRAMD.SHP/ASCORE.PAL' : 'SSCRAMD.SHP/SSCORE.PAL'}
    >
      <img
        className="campaign-score-background"
        data-testid="campaign-score-background"
        src={resolveCampaignAssetUrl(`campaign/ui/score/${side}-background.png`, 'image/png')}
        width={632}
        height={568}
        alt=""
        draggable={false}
      />
      <img
        className="campaign-score-transition"
        data-testid="campaign-score-transition"
        src={framePath(side, 'transition', transitionFrame)}
        width={472}
        height={448}
        alt=""
        draggable={false}
      />
      <img
        className="campaign-score-animation"
        data-testid="campaign-score-animation"
        src={framePath(side, 'animation', animationFrame)}
        width={424}
        height={side === 'allied' ? 220 : 230}
        alt=""
        draggable={false}
        style={{ visibility: assembled ? 'visible' : 'hidden' }}
      />
      <div
        className="campaign-score-copy"
        data-testid="campaign-score-copy"
        style={{ visibility: assembled ? 'visible' : 'hidden' }}
      >
        <div className="campaign-score-rank" data-testid="campaign-score-rank">{content.title}</div>
        <div className="campaign-score-message" data-testid="campaign-score-message">{content.message}</div>
        <div className="campaign-score-kills">
          <span>{text(strings, 'GUI:HeadsTaken', 'Enemies Destroyed')}</span>
          <strong data-testid="campaign-score-kills">{content.enemiesDestroyed}</strong>
        </div>
        <div className="campaign-score-time campaign-score-par-time">
          <span>{text(strings, 'GUI:ParTime', 'Par Time')}</span>
          <strong data-testid="campaign-score-par-time">{content.parTime}</strong>
        </div>
        <div className="campaign-score-time campaign-score-your-time">
          <span>{text(strings, 'GUI:YourTime', 'Your Time')}</span>
          <strong data-testid="campaign-score-your-time">{content.elapsedTime}</strong>
        </div>
      </div>
    </div>
  );
}
