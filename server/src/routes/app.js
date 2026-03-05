import express from 'express';
import { query } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getWeather, getDemoWeather } from '../services/weatherService.js';
import { buildTasks, computeRisk, computeSuitability, stageForDay } from '../services/planningService.js';
import { detectIntent, buildAnswer } from '../services/askService.js';
import { addDays, daysBetween } from '../utils/date.js';

const router = express.Router();
router.use(requireAuth);

router.post('/farms/me', requireRole('farmer'), async (req, res) => {
  const { state, district, taluk, village, soil_type, water_source, lat, lng } = req.body;
  const existing = await query('SELECT id FROM farms WHERE user_id=$1', [req.user.id]);
  const params = [req.user.id, state, district, taluk, village, soil_type, water_source, lat, lng];
  if (existing.rowCount) {
    await query('UPDATE farms SET state=$2,district=$3,taluk=$4,village=$5,soil_type=$6,water_source=$7,lat=$8,lng=$9 WHERE user_id=$1', params);
  } else {
    await query('INSERT INTO farms(user_id,state,district,taluk,village,soil_type,water_source,lat,lng) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)', params);
  }
  const { rows } = await query('SELECT * FROM farms WHERE user_id=$1', [req.user.id]);
  res.json(rows[0]);
});

router.get('/farms/me', requireRole('farmer'), async (req, res) => {
  const { rows } = await query('SELECT * FROM farms WHERE user_id=$1', [req.user.id]);
  res.json(rows[0] || null);
});

router.get('/crops', async (_req, res) => {
  const { rows } = await query('SELECT id,crop_name,duration_days,water_need_level,best_months,suitable_soils FROM crop_guides ORDER BY crop_name');
  res.json(rows);
});

router.get('/crops/:cropName', async (req, res) => {
  const { rows } = await query('SELECT * FROM crop_guides WHERE lower(crop_name)=lower($1)', [req.params.cropName]);
  if (!rows[0]) return res.status(404).json({ error: 'Crop not found' });
  res.json(rows[0]);
});

router.post('/plan/generate', requireRole('farmer'), async (req, res) => {
  const { crop_name, planting_date, soil_type, water_source, area_acres, location, lat, lng, demo_mode } = req.body;
  if (!crop_name || !planting_date) return res.status(400).json({ error: 'crop_name and planting_date required' });
  const { rows } = await query('SELECT * FROM crop_guides WHERE lower(crop_name)=lower($1)', [crop_name]);
  const crop = rows[0];
  if (!crop) return res.status(404).json({ error: 'Crop not found' });
  const guide = crop.guide_json;
  const suit = computeSuitability(crop, soil_type);
  const today = new Date().toISOString().slice(0, 10);
  const day = Math.max(0, daysBetween(planting_date, today));
  const weather = lat && lng ? await getWeather(lat, lng, !!demo_mode) : getDemoWeather('normal');
  const risk = computeRisk(weather, water_source || 'canal');
  res.json({
    crop_name,
    location,
    area_acres,
    suitability: suit.suitability,
    reasons: suit.reasons,
    harvest_estimate_date: addDays(planting_date, crop.duration_days),
    stage_now: stageForDay(guide.stages, day),
    next_7_days_tasks: buildTasks(guide, planting_date, today),
    pests_watchlist_summary: guide.pests_diseases?.slice(0, 3) || [],
    maintenance_tips: guide.maintenance_checklist || [],
    risk_preview: risk
  });
});

async function enrichPlanting(planting) {
  const { rows: cropRows } = await query('SELECT * FROM crop_guides WHERE id=$1', [planting.crop_guide_id]);
  const crop = cropRows[0];
  const { rows: farmRows } = await query('SELECT * FROM farms WHERE id=$1', [planting.farm_id]);
  const farm = farmRows[0];
  const weather = farm?.lat && farm?.lng ? await getWeather(farm.lat, farm.lng) : getDemoWeather('normal');
  const risk = computeRisk(weather, farm?.water_source, planting.simulation_state || {});
  const tasks = buildTasks(crop.guide_json, planting.planting_date);
  return { crop, farm, risk, tasks };
}

router.post('/plantings/start', requireRole('farmer'), async (req, res) => {
  const { crop_name, planting_date, area_acres } = req.body;
  const farmResult = await query('SELECT * FROM farms WHERE user_id=$1', [req.user.id]);
  const farm = farmResult.rows[0];
  if (!farm) return res.status(400).json({ error: 'Create farm profile first' });
  const cropResult = await query('SELECT * FROM crop_guides WHERE lower(crop_name)=lower($1)', [crop_name]);
  const crop = cropResult.rows[0];
  if (!crop) return res.status(404).json({ error: 'Crop not found' });
  const ins = await query('INSERT INTO plantings(user_id,farm_id,crop_guide_id,planting_date,area_acres,status) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', [req.user.id, farm.id, crop.id, planting_date, area_acres, 'active']);
  const planting = ins.rows[0];
  const { risk, tasks } = await enrichPlanting(planting);
  await query('UPDATE plantings SET risk_score=$1,risk_reason=$2 WHERE id=$3', [risk.riskScore, risk.riskReason, planting.id]);
  for (const t of tasks) await query('INSERT INTO tasks(planting_id,task_date,task_type,message) VALUES ($1,$2,$3,$4)', [planting.id, t.task_date, t.task_type, t.message]);
  for (const a of risk.alerts) await query('INSERT INTO alerts(planting_id,severity,alert_type,message) VALUES ($1,$2,$3,$4)', [planting.id, a.severity, a.alert_type, a.message]);
  res.json({ planting_id: planting.id, risk_score: risk.riskScore, alerts: risk.alerts.length, tasks: tasks.length });
});

router.get('/plantings/my', requireRole('farmer'), async (req, res) => {
  const { rows } = await query(`SELECT p.*, c.crop_name FROM plantings p JOIN crop_guides c ON p.crop_guide_id=c.id WHERE p.user_id=$1 ORDER BY p.created_at DESC`, [req.user.id]);
  res.json(rows);
});

router.get('/plantings/:id/dashboard', async (req, res) => {
  const where = req.user.role === 'admin' ? 'p.id=$1' : 'p.id=$1 AND p.user_id=$2';
  const params = req.user.role === 'admin' ? [req.params.id] : [req.params.id, req.user.id];
  const { rows } = await query(`SELECT p.*, c.crop_name,c.duration_days,c.guide_json FROM plantings p JOIN crop_guides c ON p.crop_guide_id=c.id WHERE ${where}`, params);
  const planting = rows[0];
  if (!planting) return res.status(404).json({ error: 'Planting not found' });
  const { rows: tasks } = await query('SELECT * FROM tasks WHERE planting_id=$1 ORDER BY task_date', [planting.id]);
  const { rows: alerts } = await query('SELECT * FROM alerts WHERE planting_id=$1 ORDER BY created_at DESC LIMIT 10', [planting.id]);
  const day = Math.max(0, daysBetween(planting.planting_date, new Date().toISOString().slice(0, 10)));
  const stage = stageForDay(planting.guide_json.stages, day);
  res.json({ planting, stage, harvest_eta: addDays(planting.planting_date, planting.duration_days), timeline_progress: Math.min(100, Math.round((day / planting.duration_days) * 100)), tasks, alerts, pest_watchlist: planting.guide_json.pests_diseases, irrigation: planting.guide_json.irrigation_plan, fertilizer: planting.guide_json.fertilizer_plan });
});

router.patch('/tasks/:id/done', async (req, res) => {
  await query('UPDATE tasks SET is_done=$1 WHERE id=$2', [!!req.body.is_done, req.params.id]);
  res.json({ ok: true });
});

router.post('/ask', async (req, res) => {
  const { question, crop_name, location, planting_id, demo_mode } = req.body;
  if (!question) return res.status(400).json({ error: 'question required' });
  const intent = detectIntent(question);
  const cropResult = crop_name ? await query('SELECT * FROM crop_guides WHERE lower(crop_name)=lower($1)', [crop_name]) : { rows: [] };
  const cropGuide = cropResult.rows[0];
  const schemes = (await query('SELECT * FROM schemes ORDER BY created_at DESC LIMIT 5')).rows;
  let weather = null;
  if (intent === 'weather') {
    if (location?.lat && location?.lng) weather = await getWeather(location.lat, location.lng, !!demo_mode);
    else weather = getDemoWeather('normal');
  }
  if (planting_id && !cropGuide) {
    const byPlanting = await query('SELECT c.* FROM plantings p JOIN crop_guides c ON p.crop_guide_id=c.id WHERE p.id=$1', [planting_id]);
    if (byPlanting.rows[0]) byPlanting.rows[0].guide_json = byPlanting.rows[0].guide_json;
  }
  const answer = buildAnswer({ intent, cropGuide, schemes, weather });
  await query('INSERT INTO qa_messages(user_id,question,answer,intent) VALUES ($1,$2,$3,$4)', [req.user.id, question, answer, intent]);
  res.json({ intent, ...answer });
});

router.get('/weather', async (req, res) => {
  const { lat, lng } = req.query;
  if (!lat || !lng) return res.status(400).json({ error: 'lat and lng required' });
  const data = await getWeather(lat, lng);
  res.json(data);
});

router.get('/weather/demo', (req, res) => {
  const { scenario = 'normal' } = req.query;
  res.json(getDemoWeather(scenario));
});

router.post('/simulations/:plantingId', requireRole('farmer', 'admin'), async (req, res) => {
  const { scenario } = req.body;
  const map = { rain: { rain24h: 40, humidity: 90 }, drought: { rain24h: 0, tempMax: 39 }, low_moisture: { rain24h: 1, tempMax: 36 } };
  const state = map[scenario];
  if (!state) return res.status(400).json({ error: 'Invalid scenario' });
  const { rows } = await query('SELECT * FROM plantings WHERE id=$1', [req.params.plantingId]);
  const planting = rows[0];
  if (!planting) return res.status(404).json({ error: 'Planting not found' });
  if (req.user.role === 'farmer' && planting.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  await query('UPDATE plantings SET simulation_state=$1 WHERE id=$2', [state, planting.id]);
  const { risk, tasks } = await enrichPlanting({ ...planting, simulation_state: state });
  await query('UPDATE plantings SET risk_score=$1,risk_reason=$2 WHERE id=$3', [risk.riskScore, risk.riskReason, planting.id]);
  await query('DELETE FROM alerts WHERE planting_id=$1', [planting.id]);
  await query('DELETE FROM tasks WHERE planting_id=$1 AND task_date>=CURRENT_DATE', [planting.id]);
  for (const a of risk.alerts) await query('INSERT INTO alerts(planting_id,severity,alert_type,message) VALUES ($1,$2,$3,$4)', [planting.id, a.severity, a.alert_type, a.message]);
  for (const t of tasks) await query('INSERT INTO tasks(planting_id,task_date,task_type,message) VALUES ($1,$2,$3,$4)', [planting.id, t.task_date, t.task_type, t.message]);
  res.json({ risk_score: risk.riskScore, alerts: risk.alerts });
});

router.get('/map/plantings', async (req, res) => {
  const filter = req.user.role === 'admin' ? '' : 'WHERE p.user_id=$1';
  const params = req.user.role === 'admin' ? [] : [req.user.id];
  const { rows } = await query(`SELECT p.id,p.risk_score,p.risk_reason,p.planting_date,c.crop_name,f.lat,f.lng,(SELECT count(*) FROM alerts a WHERE a.planting_id=p.id) alert_count FROM plantings p JOIN crop_guides c ON p.crop_guide_id=c.id JOIN farms f ON p.farm_id=f.id ${filter}` , params);
  res.json(rows);
});

router.get('/schemes', async (_req, res) => res.json((await query('SELECT * FROM schemes ORDER BY created_at DESC')).rows));

router.post('/admin/schemes', requireRole('admin'), async (req, res) => {
  const { title, description, eligibility, documents, steps } = req.body;
  const { rows } = await query('INSERT INTO schemes(title,description,eligibility,documents,steps) VALUES ($1,$2,$3,$4,$5) RETURNING *', [title, description, eligibility, documents, steps]);
  res.json(rows[0]);
});
router.put('/admin/schemes/:id', requireRole('admin'), async (req, res) => {
  const { title, description, eligibility, documents, steps } = req.body;
  const { rows } = await query('UPDATE schemes SET title=$1,description=$2,eligibility=$3,documents=$4,steps=$5,updated_at=now() WHERE id=$6 RETURNING *', [title, description, eligibility, documents, steps, req.params.id]);
  res.json(rows[0]);
});
router.post('/admin/crops', requireRole('admin'), async (req, res) => {
  const { crop_name, duration_days, water_need_level, best_months, suitable_soils, guide_json } = req.body;
  const { rows } = await query('INSERT INTO crop_guides(crop_name,duration_days,water_need_level,best_months,suitable_soils,guide_json) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', [crop_name, duration_days, water_need_level, best_months, suitable_soils, guide_json]);
  res.json(rows[0]);
});
router.put('/admin/crops/:id', requireRole('admin'), async (req, res) => {
  const { crop_name, duration_days, water_need_level, best_months, suitable_soils, guide_json } = req.body;
  const { rows } = await query('UPDATE crop_guides SET crop_name=$1,duration_days=$2,water_need_level=$3,best_months=$4,suitable_soils=$5,guide_json=$6,updated_at=now() WHERE id=$7 RETURNING *', [crop_name, duration_days, water_need_level, best_months, suitable_soils, guide_json, req.params.id]);
  res.json(rows[0]);
});

router.get('/admin/plantings', requireRole('admin'), async (_req, res) => {
  const plantings = await query('SELECT p.*,u.name AS farmer_name,c.crop_name FROM plantings p JOIN users u ON p.user_id=u.id JOIN crop_guides c ON p.crop_guide_id=c.id ORDER BY p.created_at DESC');
  const alerts = await query('SELECT a.*,c.crop_name FROM alerts a JOIN plantings p ON p.id=a.planting_id JOIN crop_guides c ON p.crop_guide_id=c.id ORDER BY a.created_at DESC LIMIT 50');
  res.json({ plantings: plantings.rows, alerts: alerts.rows });
});

export default router;
