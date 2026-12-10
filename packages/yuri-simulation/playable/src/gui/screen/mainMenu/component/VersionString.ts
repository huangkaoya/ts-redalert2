import React from 'react';

export type VersionStringProps = { value: string };

let __export_VersionString: (props: VersionStringProps) => React.ReactElement;
__export_VersionString = ({ value }) =>
  React.createElement(
    'div',
    {
      className: 'menu-version-string',
    },
    'v',
    value,
  );
export { __export_VersionString as VersionString };
