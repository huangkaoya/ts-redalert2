import * as React from 'react';

export type IframeProps = { src: string; className?: string };

let __export_Iframe: (props: IframeProps) => React.ReactElement;
__export_Iframe = ({ src, className }) =>
  React.createElement('iframe', {
    src,
    className,
  });
export { __export_Iframe as Iframe };
