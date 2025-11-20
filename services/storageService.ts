import { AppData, Booking, ValidationResult } from '../types';
import { INITIAL_DATA } from '../constants';
import { neon } from '@neondatabase/serverless';

// Helper to get Neon SQL client
const getSql = () => {
  const url = localStorage.getItem('neon_db_url');
  if (!url) return null;
  return neon(url);
};

// Helper to wrap google.script.run in a Promise (Legacy/Fallback)
const runServerFunction = (functionName: string, ...args: any[]): Promise<any> => {
  return new Promise((resolve, reject) => {
    // explicit window check to prevent fallback to localStorage in production if variable scoping issues occur
    const globalScope = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
    // @ts-ignore
    const googleObj = globalScope?.google;

    if (googleObj && googleObj.script && googleObj.script.run) {
      // @ts-ignore
      googleObj.script.run
        .withSuccessHandler((response: any) => resolve(response))
        .withFailureHandler((error: any) => reject(error))
        [functionName](...args);
    } else {
      // Fallback for local development
      console.warn(`Mocking GAS call: ${functionName}`);
      if (functionName === 'getBackendData') {
        const storedData = localStorage.getItem('mock_data');
        const storedBookings = localStorage.getItem('mock_bookings');
        resolve({
            appData: storedData ? JSON.parse(storedData) : INITIAL_DATA,
            bookings: storedBookings ? JSON.parse(storedBookings) : []
        });
        return;
      }
      if (functionName === 'saveSettingsData') {
        localStorage.setItem('mock_data', args[0]);
        resolve(true);
        return;
      }
      if (functionName === 'saveBookingsData') {
        localStorage.setItem('mock_bookings', args[0]);
        resolve(true);
        return;
      }
      // Don't reject immediately in dev, allow mocking
      reject('Google Script environment not found');
    }
  });
};

export const initSchema = async () => {
    const sql = getSql();
    if (!sql) throw new Error("Neon DB URL not configured");

    // Create tables if they don't exist
    await sql`
        CREATE TABLE IF NOT EXISTS app_settings (
            id INTEGER PRIMARY KEY,
            data JSONB
        );
    `;
    
    // We use quoted identifiers to preserve camelCase for easier JS mapping
    await sql`
        CREATE TABLE IF NOT EXISTS bookings (
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL,
            "dayIndex" INTEGER,
            "hourId" TEXT NOT NULL,
            "fieldId" TEXT NOT NULL,
            "classId" TEXT NOT NULL,
            "groupId" TEXT NOT NULL,
            "teacherId" TEXT NOT NULL
        );
    `;
    return true;
};

export const loadAllData = async (): Promise<{ appData: AppData | null, bookings: Booking[] }> => {
    const sql = getSql();
    if (sql) {
        try {
            // 1. Load Settings
            const settingsRes = await sql`SELECT data FROM app_settings WHERE id = 1`;
            const appData = settingsRes.length > 0 ? settingsRes[0].data : INITIAL_DATA;

            // 2. Load Bookings
            const bookingsRes = await sql`SELECT * FROM bookings`;
            
            // Map results to Booking type. 
            // Note: If table columns were created with quotes, neon returns them case-sensitive.
            const bookings = bookingsRes.map((row: any) => ({
                id: row.id,
                date: row.date,
                dayIndex: row.dayIndex,
                hourId: row.hourId,
                fieldId: row.fieldId,
                classId: row.classId,
                groupId: row.groupId,
                teacherId: row.teacherId
            }));

            return { appData, bookings };
        } catch (e) {
            console.error("Error loading data from Neon:", e);
            // If connection fails, throw error so UI can react or retry
            throw e;
        }
    }
    
    // Fallback to Google Apps Script or LocalStorage
    return runServerFunction('getBackendData');
};

export const saveData = async (data: AppData) => {
    const sql = getSql();
    if (sql) {
        // Upsert settings
        await sql`
            INSERT INTO app_settings (id, data)
            VALUES (1, ${data})
            ON CONFLICT (id) DO UPDATE SET data = ${data}
        `;
        return true;
    }
    return runServerFunction('saveSettingsData', JSON.stringify(data));
};

export const saveBookings = async (bookings: Booking[]) => {
    const sql = getSql();
    if (sql) {
        // Atomic replace using a DO block to simulate a transaction in one HTTP request
        // This prevents partial updates. We convert the bookings array to JSON
        // and use jsonb_array_elements to insert them efficiently.
        
        // Handle empty array case
        if (bookings.length === 0) {
            await sql`DELETE FROM bookings`;
            return true;
        }

        const json = JSON.stringify(bookings);
        
        await sql`
            DO $$
            DECLARE
                input_data jsonb := ${json};
            BEGIN
                DELETE FROM bookings;
                
                INSERT INTO bookings (id, date, "dayIndex", "hourId", "fieldId", "classId", "groupId", "teacherId")
                SELECT 
                    value->>'id',
                    value->>'date',
                    (value->>'dayIndex')::int,
                    value->>'hourId',
                    value->>'fieldId',
                    value->>'classId',
                    value->>'groupId',
                    value->>'teacherId'
                FROM jsonb_array_elements(input_data);
            END $$;
        `;
        return true;
    }
    return runServerFunction('saveBookingsData', JSON.stringify(bookings));
};

export const validateBooking = (
  newBooking: Partial<Booking>,
  existingBookings: Booking[],
  ignoreId?: string
): ValidationResult => {
  // Client-side validation to prevent obvious conflicts before sending to server
  const conflicts = existingBookings.filter(b => 
    b.date === newBooking.date && 
    b.hourId === newBooking.hourId && 
    b.id !== ignoreId
  );

  for (const b of conflicts) {
    if (b.fieldId === newBooking.fieldId) {
      return { isValid: false, error: 'האולם הזה כבר תפוס בשעה זו' };
    }
    if (b.teacherId === newBooking.teacherId) {
      return { isValid: false, error: 'המורה הזה כבר משובץ בשעה זו' };
    }
    // Optional: Add class/group conflict check if needed
    if (b.classId === newBooking.classId && b.groupId === newBooking.groupId) {
       return { isValid: false, error: 'הקבוצה הזו כבר משובצת בשעה זו' };
    }
  }

  return { isValid: true };
};
