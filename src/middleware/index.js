/**
 * Copyright © 2026 Piyush (AninetBox Hindi API) — modified/maintained version
 * ⚠️ Educational use only. Respect copyright laws.
 */

module.exports = {
  ...require('./error.middleware'),
  ...require('./not-found.middleware'),
  ...require('./validation.middleware'),
};
