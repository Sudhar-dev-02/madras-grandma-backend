const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const cors = require('cors');
const mongoose = require('mongoose');
const { config } = require('./config/env');
const connectDatabase = require('./config/db');
const { initializeModels } = require('./models');
const { optionalAuth, requireAuth, allowRoles } = require('./middleware/auth');
const { checkOrigin } = require('./middleware/origin');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const storeRoutes = require('./routes/storeRoutes');
const operationsRoutes = require('./routes/operationsRoutes');
const enquiryRoutes = require('./routes/enquiryRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const adminController = require('./controllers/adminController');
const { ensureDefaultAdmin } = require('./controllers/authController');

function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // CORS configuration
  const allowedOrigins = [
    config.APP_ORIGIN,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
  ];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || config.NODE_ENV !== 'production') {
          callback(null, true);
        } else {
          callback(new Error('CORS not allowed for this origin'));
        }
      },
      credentials: true,
    })
  );

  // Helmet Security
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client', 'https://static.zohocdn.com'],
          connectSrc: [
            "'self'",
            'https://accounts.google.com',
            'https://payments.zoho.in',
            'https://payments.zoho.com',
            'https://*.zohocdn.com',
          ],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
            'https://accounts.google.com',
            'https://static.zohocdn.com',
          ],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'https:', 'data:'],
          frameSrc: [
            'https://accounts.google.com',
            'https://payments.zoho.in',
            'https://payments.zoho.com',
          ],
          upgradeInsecureRequests: config.NODE_ENV === 'production' ? [] : null,
        },
      },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.use(checkOrigin);
  app.use(cookieParser());
  app.use(express.json({ limit: '160kb' }));

  app.get('/api/health', (_req, res) =>
    res.json({ ok: true, mode: 'preview', payments: 'manual' })
  );

  app.use('/api', optionalAuth);

  // Mount API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/store', storeRoutes);
  app.use('/api/operations', operationsRoutes);
  app.use('/api/enquiries', enquiryRoutes);
  app.use('/api/upload', uploadRoutes);
  app.use('/api/payments', paymentRoutes);

  // Media Static Folder
  const uploadDir = path.resolve(config.UPLOAD_DIR);
  app.use(
    '/api/media',
    express.static(uploadDir, {
      dotfiles: 'deny',
      index: false,
      setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
    })
  );

  // Access & Admin Audit & Staff routes
  app.get('/api/access', requireAuth, adminController.getAccess);
  app.get('/api/admin/audit', requireAuth, allowRoles('Super Admin'), adminController.getAuditLogs);
  app.get('/api/admin/staff', requireAuth, allowRoles('Super Admin'), adminController.getStaff);
  app.post('/api/admin/staff', requireAuth, allowRoles('Super Admin'), adminController.createStaff);
  app.patch('/api/admin/staff/:id', requireAuth, allowRoles('Super Admin'), adminController.updateStaff);
  app.delete('/api/admin/staff/:id', requireAuth, allowRoles('Super Admin'), adminController.deleteStaff);

  // Serve Frontend in Production
  if (config.NODE_ENV === 'production') {
    const web = path.resolve(__dirname, '../frontend/dist');
    app.use(express.static(web));
    app.get('*', (_req, res) => res.sendFile(path.join(web, 'index.html')));
  }

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}

async function start() {
  await connectDatabase();
  await initializeModels();
  await ensureDefaultAdmin();
  const app = createApp();

  const server = app.listen(config.PORT, () => {
    console.log(`Madras Grandma API listening on port ${config.PORT} (${config.NODE_ENV})`);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    });
  }

  return { app, server };
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Fatal startup error:', err);
    process.exit(1);
  });
}

module.exports = { createApp, start };

