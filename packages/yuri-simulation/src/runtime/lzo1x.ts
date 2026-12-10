import { lzo1x as impl } from '../data/encoding/lzo1x';

Object.defineProperty(globalThis, 'lzo1x', {
  configurable: true,
  writable: true,
  value: impl,
});

export const lzo1x = impl;
