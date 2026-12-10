import React, { useEffect, useState } from 'react';
import { Option } from '../../../component/Option';
import { Select } from '../../../component/Select';
import type { BoxedVar } from '../../../../util/BoxedVar';
import { isDesktopShell } from '../../../../util/userAgent';
import type { GraphicsResolution } from '../GraphicsOptions';

interface ResolutionFullScreen {
  isFullScreen(): boolean;
}

interface ResolutionStrings {
  get(key: string, ...parameters: unknown[]): string;
}

export interface ResolutionSelectProps {
  fullScreen: ResolutionFullScreen;
  resolution: BoxedVar<GraphicsResolution | undefined>;
  strings: ResolutionStrings;
}

const commonResolutions: GraphicsResolution[] = [
  { width: 1920, height: 1080 },
  { width: 1600, height: 900 },
  { width: 1280, height: 1024 },
  { width: 1366, height: 768 },
  { width: 1024, height: 768 },
  { width: 800, height: 600 },
];

function formatResolution(resolution: GraphicsResolution): string {
  return `${resolution.width} x ${resolution.height}`;
}

function getWindowResolution(): GraphicsResolution {
  return {
    width: Math.max(commonResolutions[commonResolutions.length - 1].width, window.innerWidth),
    height: Math.max(commonResolutions[commonResolutions.length - 1].height, window.innerHeight),
  };
}

function getAvailableResolutions(windowResolution: GraphicsResolution): GraphicsResolution[] {
  return commonResolutions.filter(
    (resolution, index) => (resolution.height <= windowResolution.height && resolution.width <= windowResolution.width) || index === commonResolutions.length - 1,
  );
}

export function ResolutionSelect({ resolution, fullScreen, strings }: ResolutionSelectProps): React.ReactElement {
  const electronClient = isDesktopShell();
  const [windowResolution, setWindowResolution] = useState<GraphicsResolution>(() => getWindowResolution());
  const [selectedResolution, setSelectedResolution] = useState<GraphicsResolution | undefined>(electronClient ? undefined : resolution.value);
  const [availableResolutions, setAvailableResolutions] = useState<GraphicsResolution[]>(() => getAvailableResolutions(windowResolution));
  const isFullScreen = fullScreen.isFullScreen();
  const selectedResolutionUnavailable = !!selectedResolution && !availableResolutions.find((candidate) => candidate.height === selectedResolution.height && candidate.width === selectedResolution.width);

  useEffect(() => {
    if (electronClient && resolution.value) resolution.value = undefined;
    const onResize = (): void => {
      const nextWindowResolution = getWindowResolution();
      setWindowResolution(nextWindowResolution);
      setAvailableResolutions(getAvailableResolutions(nextWindowResolution));
    };
    const onResolutionChange = (nextResolution: GraphicsResolution | undefined): void => {
      setSelectedResolution(electronClient ? undefined : nextResolution);
    };
    window.addEventListener('resize', onResize);
    resolution.onChange.subscribe(onResolutionChange);
    return () => {
      window.removeEventListener('resize', onResize);
      resolution.onChange.unsubscribe(onResolutionChange);
    };
  }, [electronClient]);

  if (isFullScreen)
    return React.createElement(
      Select<string>,
      { className: 'resolution-select', initialValue: '', disabled: true, onSelect: () => {} },
      React.createElement(Option<string>, { value: '', label: strings.get('TS:ResolutionFullScreen', formatResolution(windowResolution)) }),
    );
  if (electronClient)
    return React.createElement(
      Select<string>,
      { className: 'resolution-select', initialValue: '', disabled: true, onSelect: () => { resolution.value = undefined; } },
      React.createElement(Option<string>, { value: '', label: strings.get('TS:ResolutionFit', formatResolution(windowResolution)) }),
    );
  return React.createElement(
    Select<string>,
    {
      className: 'resolution-select',
      initialValue: selectedResolution ? formatResolution(selectedResolution) : '',
      onSelect: (value) => {
        const dimensions = value !== '' ? value.split(' x ').map((part) => Number(part)) : undefined;
        resolution.value = dimensions ? { width: dimensions[0], height: dimensions[1] } : undefined;
      },
    },
    selectedResolutionUnavailable &&
      React.createElement(Option<string>, {
        value: formatResolution(selectedResolution),
        label: `${formatResolution(selectedResolution)} (${formatResolution({ width: Math.min(selectedResolution.width, windowResolution.width), height: Math.min(selectedResolution.height, windowResolution.height) })})`,
      }),
    React.createElement(Option<string>, { value: '', label: strings.get('TS:ResolutionFit', formatResolution(windowResolution)) }),
    availableResolutions.map((availableResolution) => {
      const label = formatResolution(availableResolution);
      return React.createElement(Option<string>, { key: label, value: label, label });
    }),
  );
}
