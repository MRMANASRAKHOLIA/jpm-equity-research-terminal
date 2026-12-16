/**
 * The SEC snapshot bundled into the build by scripts/fetch-sec-snapshot.ts.
 * This is the production data source: real EDGAR XBRL facts + delayed price
 * quotes, generated offline and shipped with the app so the terminal works
 * without network access. Settings → "Refresh from SEC now" replaces it with
 * a live pull when the dev proxy (or a same-origin SEC mirror) is available.
 */
import type { SecSnapshot } from './snapshot';
import bundled from './snapshot.bundled.json';

export const BUNDLED_SNAPSHOT = bundled as SecSnapshot;
