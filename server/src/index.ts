import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import resumeRouter from './routes/resume.js';
import settingsRouter from './routes/settings.js';
import guidelinesRouter from './routes/guidelines.js';
import jobsRouter from './routes/jobs.js';
import aiRouter from './routes/ai.js';
import scraperRouter from './routes/scraper.js';
import tailorRouter from './routes/tailor.js';
import profilesRouter from './routes/profiles.js';
import exportRouter from './routes/export.js';
import coachRouter from './routes/coach.js';
import { initScheduler } from './services/scheduler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Routes
app.use('/api/resume', resumeRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/guidelines', guidelinesRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/ai', aiRouter);
app.use('/api/gemini', aiRouter); // Backward-compatible alias
app.use('/api/scraper', scraperRouter);
app.use('/api/tailor', tailorRouter);
app.use('/api/profiles', profilesRouter);
app.use('/api/export', exportRouter);
app.use('/api/coach', coachRouter);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// Serve frontend client in production
const clientDistPath = path.resolve(__dirname, '../../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

if (process.env.NODE_ENV !== 'test' && !process.argv.includes('--test-run') && !process.env.IN_TEST) {
  initScheduler().catch(console.error);
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

export default app;
