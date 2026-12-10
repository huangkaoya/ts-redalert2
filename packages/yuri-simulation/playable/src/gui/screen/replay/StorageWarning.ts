import React, { useEffect, useState } from 'react';

function s(e: number): number {
  return Math.ceil(e / 1024 / 1024);
}

export interface StorageWarningProps {
  strings: StringLookup;
}

let __export_StorageWarning: (props: StorageWarningProps) => React.ReactElement | null;
__export_StorageWarning = ({ strings: e }) => {
  const [t, i] = useState<StorageEstimate>();
  return (
    useEffect(() => {
      navigator.storage?.estimate &&
        navigator.storage
          .estimate()
          .then((e) => i(e))
          .catch((e) => console.warn("Couldn't get storage estimate", [e]));
    }, []),
    t?.quota && t.usage && t.quota - t.usage < 1048576
      ? React.createElement(
          'div',
          {
            className: 'storage-warning',
          },
          e.get('ts:storage_quota_warning', s(t.usage), s(t.quota)),
        )
      : null
  );
};
export { __export_StorageWarning as StorageWarning };
