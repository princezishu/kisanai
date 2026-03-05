import cron from 'node-cron';
import { query } from '../config/db.js';
import { buildTasks, computeRisk } from '../services/planningService.js';
import { getWeather, getDemoWeather } from '../services/weatherService.js';

export function startDailyJob() {
  cron.schedule('0 6 * * *', async () => {
    const plantings = (await query('SELECT p.*,f.lat,f.lng,f.water_source,c.guide_json FROM plantings p JOIN farms f ON p.farm_id=f.id JOIN crop_guides c ON p.crop_guide_id=c.id WHERE p.status=$1', ['active'])).rows;
    for (const p of plantings) {
      const weather = p.lat && p.lng ? await getWeather(p.lat, p.lng).catch(() => getDemoWeather('normal')) : getDemoWeather('normal');
      const risk = computeRisk(weather, p.water_source, p.simulation_state || {});
      await query('UPDATE plantings SET risk_score=$1,risk_reason=$2 WHERE id=$3', [risk.riskScore, risk.riskReason, p.id]);
      await query('DELETE FROM alerts WHERE planting_id=$1', [p.id]);
      for (const a of risk.alerts) await query('INSERT INTO alerts(planting_id,severity,alert_type,message) VALUES ($1,$2,$3,$4)', [p.id, a.severity, a.alert_type, a.message]);
      const tasks = buildTasks(p.guide_json, p.planting_date);
      await query('DELETE FROM tasks WHERE planting_id=$1 AND task_date>=CURRENT_DATE', [p.id]);
      for (const t of tasks) await query('INSERT INTO tasks(planting_id,task_date,task_type,message) VALUES ($1,$2,$3,$4)', [p.id, t.task_date, t.task_type, t.message]);
    }
  });
}
