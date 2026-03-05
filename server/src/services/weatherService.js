const demoWeather = {
  normal: { current: { temp: 29, humidity: 55 }, daily: { rain24h: 4, tempMax: 31 } },
  rain: { current: { temp: 26, humidity: 83 }, daily: { rain24h: 38, tempMax: 30 } },
  heat: { current: { temp: 37, humidity: 40 }, daily: { rain24h: 0, tempMax: 40 } }
};

export function getDemoWeather(scenario = 'normal') {
  return demoWeather[scenario] || demoWeather.normal;
}

export async function getWeather(lat, lng, forceDemo = false, scenario = 'normal') {
  if (forceDemo || process.env.DEMO_MODE === 'true') return getDemoWeather(scenario);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m&daily=temperature_2m_max,precipitation_sum&timezone=auto&forecast_days=3`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Weather fetch failed');
  const data = await res.json();
  return {
    current: {
      temp: data.current?.temperature_2m ?? 0,
      humidity: data.current?.relative_humidity_2m ?? 0
    },
    daily: {
      rain24h: data.daily?.precipitation_sum?.[0] ?? 0,
      tempMax: data.daily?.temperature_2m_max?.[0] ?? 0
    },
    raw: data
  };
}
