import { Router } from 'express';
import * as dashboard from '../services/dashboardService.js';

const router = Router();
const rid = (req) => req.user.restaurantId;
// ?period=today|7d|30d|custom&from=YYYY-MM-DD&to=YYYY-MM-DD
const range = (q) => ({ period: q.period, from: q.from, to: q.to });

router.get('/dashboard/summary', async (req, res) => {
  res.json(await dashboard.summary(rid(req)));
});

router.get('/dashboard/top-items', async (req, res) => {
  res.json(await dashboard.topItems(rid(req), range(req.query)));
});

router.get('/dashboard/bottom-items', async (req, res) => {
  res.json(await dashboard.topItems(rid(req), range(req.query), { bottom: true }));
});

router.get('/dashboard/categories', async (req, res) => {
  res.json(await dashboard.categories(rid(req), range(req.query)));
});

router.get('/dashboard/peak-hours', async (req, res) => {
  res.json(await dashboard.peakHours(rid(req), range(req.query)));
});

router.get('/dashboard/trends', async (req, res) => {
  res.json(await dashboard.trends(rid(req), range(req.query), req.query.granularity === 'week' ? 'week' : 'day'));
});

router.get('/dashboard/suggestions', async (req, res) => {
  res.json(await dashboard.suggestions(rid(req), range(req.query)));
});

export default router;
