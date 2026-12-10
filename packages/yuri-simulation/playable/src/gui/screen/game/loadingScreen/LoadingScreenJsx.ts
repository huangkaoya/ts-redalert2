import { jsx as createJsx } from '../../../jsx/jsx';
import { LoadingScreenWrapper } from './LoadingScreenWrapper';
import type { SpLoadingScreenJsx, SpLoadingScreenWrapper } from './SpLoadingScreenApiTypes';

/** Unique loading-screen jsx + ctor bridges (Sp / Mp / Replay share these). */
export const loadingScreenJsx = createJsx as never as SpLoadingScreenJsx;
export const LoadingScreenWrapperJsx = LoadingScreenWrapper as never as new (
  props: unknown,
) => SpLoadingScreenWrapper;
