/**
 * Copyright © 2026 Piyush (AninetBox Hindi API) — modified/maintained version
 * ⚠️ Educational use only. Respect copyright laws.
 */

module.exports = {
  ...require('./base.controller'),
  ...require('./scraper.controller'),
  ...require('./home.controller'),
  ...require('./type.controller'),
  ...require('./details.controller'),
  ...require('./episodes.controller'),
  ...require('./embed.controller'),
  ...require('./search.controller'),
};
