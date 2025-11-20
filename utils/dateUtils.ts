export const getStartOfWeek = (date: Date): Date => {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = d.getDate() - day;
  const start = new Date(d.setDate(diff));
  start.setHours(0, 0, 0, 0);
  return start;
};

export const addDays = (date: Date, days: number): Date => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

export const addWeeks = (date: Date, weeks: number): Date => {
  return addDays(date, weeks * 7);
};

export const formatDateISO = (date: Date): string => {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
};

export const formatDateHebrew = (date: Date): string => {
  return new Intl.DateTimeFormat('he-IL', { day: '2-digit', month: '2-digit' }).format(date);
};

export const getWeekDateRange = (startDate: Date): string => {
  const end = addDays(startDate, 5); // Friday
  return `${formatDateHebrew(startDate)} - ${formatDateHebrew(end)}`;
};