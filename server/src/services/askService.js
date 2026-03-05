const intents = [
  { key: 'weather', words: ['weather', 'rain', 'temperature', 'heat'] },
  { key: 'irrigation', words: ['irrigation', 'water', 'drip'] },
  { key: 'fertilizer', words: ['fertilizer', 'nutrient', 'urea'] },
  { key: 'disease', words: ['disease', 'fungal', 'blight'] },
  { key: 'pest', words: ['pest', 'insect', 'worm'] },
  { key: 'scheme', words: ['scheme', 'subsidy', 'government'] },
  { key: 'crop_plan', words: ['plan', 'stage', 'timeline', 'harvest'] }
];

export function detectIntent(question) {
  const q = question.toLowerCase();
  return intents.find((i) => i.words.some((w) => q.includes(w)))?.key || 'general';
}

export function buildAnswer({ intent, cropGuide, schemes, weather }) {
  const bullets = [];
  if (cropGuide) {
    bullets.push(`Crop: ${cropGuide.crop_name}`);
    bullets.push(`Duration: ${cropGuide.duration_days} days`);
  }
  if (intent === 'weather' && weather) {
    bullets.push(`Temperature: ${weather.current.temp}°C`);
    bullets.push(`Rain today: ${weather.daily.rain24h} mm`);
  }
  if (intent === 'scheme') {
    bullets.push(...schemes.slice(0, 3).map((s) => `${s.title}: ${s.eligibility}`));
  }
  if (intent === 'pest' && cropGuide) {
    bullets.push(...(cropGuide.guide_json.pests_diseases || []).slice(0, 2).map((p) => `${p.name}: ${p.prevention}`));
  }
  if (!bullets.length) bullets.push('Use farm profile + crop plan for more accurate recommendations.');
  return {
    answer_title: `KisanAI ${intent.replace('_', ' ')} guidance`,
    answer_bullets: bullets,
    action_buttons: ['Create Crop Plan Dashboard', 'View Weather', 'Open Crop Guide'],
    explanation: 'This answer is generated from rule-based intent detection, crop guides, weather and scheme records.'
  };
}
