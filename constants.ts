import { AppData } from './types';

export const DAYS = [
  { index: 0, name: 'ראשון' },
  { index: 1, name: 'שני' },
  { index: 2, name: 'שלישי' },
  { index: 3, name: 'רביעי' },
  { index: 4, name: 'חמישי' },
  { index: 5, name: 'שישי' },
];

export const INITIAL_DATA: AppData = {
  teachers: [
    { id: 't1', name: 'ישראל ישראלי' },
    { id: 't2', name: 'שרה כהן' },
    { id: 't3', name: 'משה לוי' },
  ],
  fields: [
    { id: 'f1', name: 'אולם ראשי' },
    { id: 'f2', name: 'מגרש חוץ' },
    { id: 'f3', name: 'חדר כושר' },
  ],
  classes: [
    { id: 'c1', name: 'י׳-1' },
    { id: 'c2', name: 'י׳-2' },
    { id: 'c3', name: 'י״א-1' },
    { id: 'c4', name: 'י״ב-3' },
  ],
  groups: [
    { id: 'g1', name: 'בנים' },
    { id: 'g2', name: 'בנות' },
    { id: 'g3', name: 'מעורב' },
  ],
  hours: [
    { id: 'h1', name: 'שיעור 1', start: '08:00', end: '08:45' },
    { id: 'h2', name: 'שיעור 2', start: '08:50', end: '09:35' },
    { id: 'h3', name: 'שיעור 3', start: '09:50', end: '10:35' },
    { id: 'h4', name: 'שיעור 4', start: '10:40', end: '11:25' },
    { id: 'h5', name: 'שיעור 5', start: '11:35', end: '12:20' },
    { id: 'h6', name: 'שיעור 6', start: '12:25', end: '13:10' },
    { id: 'h7', name: 'שיעור 7', start: '13:20', end: '14:05' },
  ]
};