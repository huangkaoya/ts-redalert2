import type { Sentry } from '../../util/Sentry';

export type ResourceLoadReporter = Pick<Sentry, 'setResourceContext'>;
