export const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export const daysBetween = (a, b) => Math.floor((new Date(b) - new Date(a)) / 86400000);
