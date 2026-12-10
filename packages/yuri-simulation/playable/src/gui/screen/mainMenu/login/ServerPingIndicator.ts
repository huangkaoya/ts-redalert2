import classNames from 'classnames';
import React from 'react';
import * as ImageModule from '../../../component/Image';
import type { ImageComponent } from '../../../component/ImageContext';
import { getPingQuality, PingQuality, pingIconByQuality } from '../../../component/PingTypes';

const Image = ImageModule.Image as ImageComponent;
const classByPingQuality = new Map<PingQuality, string>()
  .set(PingQuality.Bad, 'ping-bad')
  .set(PingQuality.Average, 'ping-avg')
  .set(PingQuality.Good, 'ping-good');

export interface ServerPingIndicatorProps {
  ping: number;
  strings: StringLookup;
}

let __export_ServerPingIndicator: (props: ServerPingIndicatorProps) => React.ReactElement;
__export_ServerPingIndicator = ({ ping, strings }) => {
    const quality = getPingQuality(ping);
    return React.createElement(
      'div',
      {
        className: 'server-ping',
      },
      React.createElement(
        'span',
        {
          className: classNames('ping-text', classByPingQuality.get(quality)),
        },
        strings.get('TS:PingValue', ping),
      ),
      React.createElement(Image, {
        src: pingIconByQuality.get(quality) + '.pcx',
      }),
    );
  };
export { __export_ServerPingIndicator as ServerPingIndicator };
