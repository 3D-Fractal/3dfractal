// Gregorian Easter (Meeus/Jones/Butcher). Count from March 1 so April 1 is
// day 32 and the whole holiday can be compared without elapsed hours or DST.
function easterSunday(year) {
  const century = Math.floor(year / 100);
  const within = year % 100;
  const cycle = year % 19;
  const lunarCorrection = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);
  const moon = (19 * cycle + century - Math.floor(century / 4) - lunarCorrection + 15) % 30;
  const offset = (32 + 2 * (century % 4) + 2 * Math.floor(within / 4) - moon - within % 4) % 7;
  const correction = Math.floor((cycle + 11 * moon + 22 * offset) / 451);
  return 22 + moon + offset - 7 * correction;
}

export function occasionOn(date, lang) {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (month === 12) {
    if (day >= 30) return 'newyear';
    if (day >= 27) return 'holidays';
    if (day >= 20) return 'christmas';
    if (day === 13 && (lang === 'sv' || lang === 'no')) return 'lucia';
  }
  if (month === 1 && day <= 3) return 'newyear';
  if (month === 10 && day === 31) return 'halloween';
  if (month === 3 || month === 4) {
    const relativeDay = day + (month === 4 ? 31 : 0) - easterSunday(date.getFullYear());
    if (relativeDay >= -3 && relativeDay <= 1) return 'easter';
  }

  if (lang === 'no') {
    if (month === 5 && day === 17) return 'norway';
    if (month === 6 && day === 23) return 'sankthans';
  }
  if (lang === 'sv') {
    if (month === 4 && day === 30) return 'valborg';
    if (month === 6 && day === 6) return 'sweden';
    if (month === 6) {
      const weekday = date.getDay();
      if (weekday === 5 && day >= 19 && day <= 25) return 'midsummer';
      if (weekday === 6 && day >= 20 && day <= 26) return 'midsummer';
    }
  }
  return null;
}
