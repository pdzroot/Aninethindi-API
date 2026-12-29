/**
 * Router Configuration
 * Copyright © 2026 Piyush (AninetBox Hindi API) — modified/maintained version
 * ⚠️ Educational use only. Respect copyright laws.
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');
const { config } = require('./config');
const { errorMiddleware } = require('./middleware/error.middleware');
const { notFoundMiddleware } = require('./middleware/not-found.middleware');
const { responseMiddleware } = require('./middleware/response.middleware');
const apiRoutes = require('./routes');

function getCorsOrigin(origin) {
  if (origin === '*' || !origin) return '*';
  if (typeof origin === 'string' && origin.includes(',')) {
    return origin.split(',').map((o) => o.trim());
  }
  return origin;
}

function getAllowedOrigins() {
  const origin = process.env.CORS_ORIGIN || '*';
  if (origin === '*') return '*';
  if (typeof origin === 'string' && origin.includes(',')) {
    return origin.split(',').map((o) => o.trim());
  }
  return [origin];
}

function setupRouter(app) {
  // Security middleware
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          "frame-src": ["'self'", "https:", "http:"],
          "img-src": ["'self'", "data:", "https:", "http:"],
          "media-src": ["'self'", "https:", "http:", "blob:"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // Origin blocking middleware for API routes only
  app.use('/api', (req, res, next) => {
    const allowedOrigins = getAllowedOrigins();
    
    // If '*' is allowed, skip origin check
    if (allowedOrigins === '*') {
      return next();
    }

    const origin = req.headers.origin;
    const referer = req.headers.referer || req.headers.referrer;
    
    // Extract origin from referer if origin is not present
    let requestOrigin = origin;
    if (!requestOrigin && referer) {
      try {
        const refererUrl = new URL(referer);
        requestOrigin = refererUrl.origin;
      } catch (e) {
        // Invalid referer URL, ignore
      }
    }
    
    // Block requests without origin or referer
    if (!requestOrigin) {
      return res.status(403).sendFile(path.join(__dirname, '../public/403.html'));
    }

    // Check if origin is in allowed list
    if (Array.isArray(allowedOrigins) && allowedOrigins.includes(requestOrigin)) {
      return next();
    }

    // Block the request - origin not allowed
    return res.status(403).sendFile(path.join(__dirname, '../public/403.html'));
  });

  // CORS configuration
  const corsOptions = {
    origin: getCorsOrigin(config.cors.origin),
    credentials: config.cors.credentials,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
  app.use(cors(corsOptions));
  app.use(express.json());

  // Compression middleware
  app.use(compression());

  // Only allow GET requests for API routes (except POST /api/embed validator)
  app.use('/api', (req, res, next) => {
    if (req.method === 'POST' && req.path === '/embed') {
      return next();
    }
    if (req.method !== 'GET' && req.method !== 'OPTIONS') {
      return res.status(405).json({
        error: 'Method Not Allowed',
        message: 'Only GET requests are allowed',
      });
    }
    next();
  });

  // Safe embed URL allowlist validator
  const ALLOWED_EMBED_HOSTS = new Set([
    'www.youtube.com',
    'youtube.com',
    'www.youtube-nocookie.com',
    'player.vimeo.com',
  ]);
  app.post('/api/embed', (req, res) => {
    const { embedUrl } = req.body || {};
    if (!embedUrl || typeof embedUrl !== 'string') {
      return res.status(400).json({ success: false, error: 'Embed URL required' });
    }
    try {
      const url = new URL(embedUrl.trim());
      if (url.protocol !== 'https:') {
        return res.status(400).json({ success: false, error: 'Only HTTPS embed URLs are allowed' });
      }
      if (!ALLOWED_EMBED_HOSTS.has(url.hostname)) {
        return res.status(403).json({ success: false, error: 'Video host not allowed' });
      }
      return res.json({
        success: true,
        playerType: 'iframe',
        host: url.hostname,
        embedUrl: url.href,
      });
    } catch {
      return res.status(400).json({ success: false, error: 'Invalid URL' });
    }
  });

  // Serve static files from public directory
  const publicPath = path.join(__dirname, '../public');
  app.use(express.static(publicPath, {
    index: 'index.html',
    extensions: ['html', 'htm']
  }));

  // API response middleware - automatically wraps responses with success, timestamp
  app.use('/api', responseMiddleware);

  // API routes
  app.use('/api', apiRoutes);

  // Serve index.html for root route
  app.get('/', (_req, res) => {
    const indexPath = path.join(__dirname, '../public/index.html');
    res.sendFile(indexPath, (err) => {
      if (err) {
        logger.error('Error serving index.html', err);
        res.status(500).send('Error loading page');
      }
    });
  });

  // 404 handling middleware (must be after all routes)
  // This will handle unmatched routes - JSON for API, HTML for others
  app.use(notFoundMiddleware);

  // Error handling middleware (must be last)
  app.use(errorMiddleware);
}

module.exports = { setupRouter };
