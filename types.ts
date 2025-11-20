
export interface SimpleItem {
  id: string;
  name: string;
}

export interface HourItem extends SimpleItem {
  start: string;
  end: string;
}

export interface AppData {
  teachers: SimpleItem[];
  fields: SimpleItem[];
  classes: SimpleItem[];
  groups: SimpleItem[];
  hours: HourItem[];
}

export interface Booking {
  id: string;
  date: string; // YYYY-MM-DD
  dayIndex?: number; // Deprecated but kept for potential legacy support
  hourId: string;
  fieldId: string;
  classId: string;
  groupId: string;
  teacherId: string;
}

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

export enum ViewState {
  SCHEDULE = 'SCHEDULE',
  SETTINGS = 'SETTINGS'
}

// Google Apps Script Global Types
declare global {
  var google: {
    script: {
      run: {
        withSuccessHandler: (callback: (data: any) => void) => {
          withFailureHandler: (callback: (error: Error) => void) => any;
        };
        [key: string]: any;
      };
    };
  };
}
