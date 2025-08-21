const express = require('express');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const NodeCache = require('node-cache');
require('dotenv').config();

// Import route handlers
const weatherRoutes = require('./routes/weather');
const outageRoutes = require('./routes/outages');
const alertRoutes = require('./routes/alerts');
const energyRoutes = require('./routes/energy');
const notificationRoutes = require('./routes/notifications');

const app = express();
const PORT = process.env.PORT || 5000;

// Cache instance
const cache = new NodeCache({ stdTTL: 300 }); // 5 minutes default
app.locals.cache = cache;

// Security middleware
app.use(helmet());
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// CORS configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://hydroalert.ca', 'https://www.hydroalert.ca']
    : ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api/weather', weatherRoutes);
app.use('/api/outages', outageRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/energy', energyRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: '1.0.0'
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'HydroAlert GTA Backend API',
    version: '1.0.0',
    documentation: '/api/health',
    endpoints: [
      '/api/weather/:location',
      '/api/outages/:location',
      '/api/alerts/:location',
      '/api/energy/costs/:province',
      '/api/notifications/subscribe'
    ]
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal Server Error' 
      : err.message,
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl,
    timestamp: new Date().toISOString()
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

const server = app.listen(PORT, () => {
  console.log(`🚀 HydroAlert Backend API running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV}`);
  console.log(`🌡️  Weather API: ${process.env.OPENMETEO_API_URL}`);
  console.log(`⚡ Cache enabled with ${cache.options.stdTTL}s TTL`);
});

module.exports = app;
