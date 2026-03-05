import { addDays, daysBetween } from '../utils/date.js';

export function stageForDay(stages, day) {
  return stages.find((s) => day >= s.start_day && day <= s.end_day) || stages[0];
}

export function buildTasks(guide, plantingDate, today = new Date().toISOString().slice(0, 10)) {
  const day = Math.max(0, daysBetween(plantingDate, today));
  const tasks = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const taskDate = addDays(today, offset);
    const stage = stageForDay(guide.stages, day + offset);
    tasks.push({ task_date: taskDate, task_type: 'stage', message: `${stage.name}: ${stage.what_to_do}` });
  }
  tasks.push({ task_date: today, task_type: 'irrigation', message: guide.irrigation_plan?.[0] || 'Check irrigation needs.' });
  tasks.push({ task_date: addDays(today, 2), task_type: 'fertilizer', message: guide.fertilizer_plan?.[0] || 'Review nutrient plan.' });
  return tasks;
}

export function computeSuitability(guide, soilType) {
  const suitable = (guide.suitable_soils || []).map((s) => s.toLowerCase());
  if (suitable.includes((soilType || '').toLowerCase())) {
    return { suitability: 'good', reasons: ['Soil matches crop preferred soils'] };
  }
  return { suitability: 'medium', reasons: ['Soil is not ideal; improve with organic matter and drainage checks'] };
}

export function computeRisk(weather, waterSource, simulation = {}) {
  let score = 20;
  const reasons = [];
  const alerts = [];
  const rain = simulation.rain24h ?? weather.daily.rain24h;
  const tempMax = simulation.tempMax ?? weather.daily.tempMax;
  const humidity = simulation.humidity ?? weather.current.humidity;

  if (rain > 20) {
    score += 30;
    reasons.push('Heavy rain forecast');
    alerts.push({ severity: 'high', alert_type: 'rain', message: 'Heavy rain expected; avoid irrigation/spraying.' });
  }
  if (tempMax > 35) {
    score += 25;
    reasons.push('Heatwave conditions');
    alerts.push({ severity: 'medium', alert_type: 'heat', message: 'High temperature expected; irrigate during cool hours.' });
  }
  if (humidity > 80) {
    score += 15;
    reasons.push('High humidity fungal risk');
    alerts.push({ severity: 'medium', alert_type: 'humidity', message: 'High humidity; monitor fungal symptoms.' });
  }
  if (String(waterSource).toLowerCase() === 'rainfed' && rain < 3) {
    score += 10;
    reasons.push('Rainfed with low rain forecast');
    alerts.push({ severity: 'medium', alert_type: 'drought', message: 'Low rainfall forecast; conserve moisture.' });
  }
  return { riskScore: Math.min(100, score), riskReason: reasons.join('; ') || 'Stable weather', alerts };
}
