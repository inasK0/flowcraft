import type { Api } from './api';
import { createLocalApi } from './localApi';
import { usePreferences } from './preferences';
import { createSamples } from './samples';

/** The one place that decides which backend the app talks to. */
export const api: Api = createLocalApi('flowcraft', () =>
  createSamples(usePreferences.getState().language),
);

export { ConflictError, type Api } from './api';
