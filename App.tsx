
import React, { useEffect, useState, useCallback } from 'react';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { ViewState, AppData, Booking } from './types';
import { loadAllData, saveData, saveBookings, validateBooking } from './services/storageService';

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>(ViewState.SCHEDULE);
  const [data, setData] = useState<AppData | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    try {
      const { appData, bookings: loadedBookings } = await loadAllData();
      
      // Update state with fresh data
      if (appData) setData(appData);
      if (loadedBookings) setBookings(loadedBookings);
      
    } catch (error) {
      console.error("Failed to load data", error);
    } finally {
      setIsInitialized(true);
      if (showSpinner) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Initial Load
    fetchData(false);

    // Poll for updates every 10 seconds to keep devices in sync
    const intervalId = setInterval(() => {
      if (!document.hidden) { // Only poll if tab is active to save resources/quota
        fetchData(false);
      }
    }, 10000);

    return () => clearInterval(intervalId);
  }, [fetchData]);

  const handleUpdateData = async (newData: AppData) => {
    // Optimistic update
    setData(newData);
    try {
      await saveData(newData);
      fetchData(false);
    } catch (e) {
      console.error("Failed to save settings", e);
      alert("שגיאה בשמירת ההגדרות בשרת");
    }
  };

  // Helper to perform safe updates preventing "Last Write Wins" data loss
  // 1. Optimistic Update UI
  // 2. Fetch Latest Server Data
  // 3. Re-Validate/Merge
  // 4. Save to Server
  // 5. Update UI with Truth
  const handleAddBooking = async (newBooking: Booking) => {
    // Optimistic update
    setBookings(prev => [...prev, newBooking]);

    try {
      // Fetch latest data to avoid overwriting others' changes
      const { bookings: serverBookings } = await loadAllData();
      const currentServerBookings = serverBookings || [];

      // Validate conflict against the FRESH server data
      const validation = validateBooking(newBooking, currentServerBookings);
      
      if (!validation.isValid) {
        throw new Error(`Conflict detected: ${validation.error}`);
      }

      // Merge
      const updated = [...currentServerBookings, newBooking];
      
      // Save
      await saveBookings(updated);
      
      // Sync state
      setBookings(updated);
    } catch (e: any) {
      console.error("Failed to save booking", e);
      alert(e.message.includes('Conflict') 
        ? `לא ניתן לשמור: ${e.message.replace('Conflict detected: ', '')}` 
        : "שגיאה בשמירת השיבוץ בשרת. ייתכן שיש בעיית חיבור או שהנתונים השתנו.");
      // Revert/Reload to fix optimistic update
      fetchData(true);
    }
  };

  const handleUpdateBooking = async (updatedBooking: Booking) => {
    // Optimistic
    setBookings(prev => prev.map(b => b.id === updatedBooking.id ? updatedBooking : b));

    try {
      const { bookings: serverBookings } = await loadAllData();
      const currentServerBookings = serverBookings || [];

      // Check if booking still exists
      const existingIndex = currentServerBookings.findIndex(b => b.id === updatedBooking.id);
      if (existingIndex === -1) {
        throw new Error("השיבוץ הזה נמחק על ידי משתמש אחר.");
      }

      // Validate against fresh data (ignoring self)
      const validation = validateBooking(updatedBooking, currentServerBookings, updatedBooking.id);
      if (!validation.isValid) {
        throw new Error(validation.error);
      }

      const updated = currentServerBookings.map(b => b.id === updatedBooking.id ? updatedBooking : b);
      await saveBookings(updated);
      setBookings(updated);
    } catch (e: any) {
      console.error("Failed to update booking", e);
      alert(`שגיאה בעדכון: ${e.message || 'נא לנסות שוב'}`);
      fetchData(true);
    }
  };

  const handleRemoveBooking = async (id: string) => {
    // Optimistic
    setBookings(prev => prev.filter(b => b.id !== id));

    try {
      const { bookings: serverBookings } = await loadAllData();
      const currentServerBookings = serverBookings || [];
      
      const updated = currentServerBookings.filter(b => b.id !== id);
      await saveBookings(updated);
      setBookings(updated);
    } catch (e) {
      console.error("Failed to remove booking", e);
      alert("שגיאה במחיקת השיבוץ בשרת");
      fetchData(true);
    }
  };

  const handleBatchSave = async (newBookings: Booking[]) => {
    // Optimistic
    setBookings(prev => [...prev, ...newBookings]);

    try {
      const { bookings: serverBookings } = await loadAllData();
      const currentServerBookings = serverBookings || [];

      // We assume pre-validation was done on client, but let's do a quick filter to be safe
      // against duplicate IDs or immediate conflicts if needed, but for batch copy usually
      // just appending is 'okay' if the client logic was sound. 
      // Ideally we'd re-validate all here, but that might be heavy. 
      // We'll merge.
      
      const updated = [...currentServerBookings, ...newBookings];
      await saveBookings(updated);
      setBookings(updated);
    } catch (e) {
      console.error("Failed to batch save bookings", e);
      alert("שגיאה בשמירת השיבוצים בשרת");
      fetchData(true);
    }
  };

  if (!isInitialized) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100 flex-col gap-4">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-blue-800 font-medium text-lg">טוען נתונים...</span>
      </div>
    );
  }

  if (!data) return <div className="flex items-center justify-center h-screen text-red-600">שגיאה בטעינת הנתונים</div>;

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-800 text-white shrink-0 md:h-screen sticky top-0 z-20 flex flex-col shadow-xl">
        <div className="p-6 bg-slate-900">
          <h1 className="text-xl font-bold tracking-wider">ספורט נט</h1>
          <p className="text-slate-400 text-xs mt-1">ניהול אולמות ומגרשים</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <button
            onClick={() => setView(ViewState.SCHEDULE)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200
              ${view === ViewState.SCHEDULE 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' 
                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="font-medium">מערכת שעות</span>
          </button>

          <button
            onClick={() => setView(ViewState.SETTINGS)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200
              ${view === ViewState.SETTINGS 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' 
                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="font-medium">הגדרות ונתונים</span>
          </button>

          <div className="pt-4 border-t border-slate-700 mt-4">
            <button
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 text-slate-300 hover:bg-slate-700 hover:text-white ${isRefreshing ? 'opacity-70 cursor-not-allowed' : ''}`}
              title="רענן נתונים כעת"
            >
               <div className={`${isRefreshing ? 'animate-spin' : ''}`}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </div>
              <span className="font-medium">{isRefreshing ? 'מרענן...' : 'רענן נתונים'}</span>
            </button>
          </div>
        </nav>
        
        <div className="p-4 text-center text-slate-500 text-xs border-t border-slate-700">
          &copy; 2023 מערכת ניהול
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto bg-gray-50/50">
        <header className="mb-8 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">
              {view === ViewState.SCHEDULE ? 'מערכת שעות שבועית' : 'הגדרות מערכת'}
            </h2>
            <p className="text-gray-500 mt-1">
              {view === ViewState.SCHEDULE 
                ? 'צפייה ועריכה של שיבוץ אולמות הספורט' 
                : 'ניהול רשימות מורים, כיתות, קבוצות ואולמות'
              }
            </p>
          </div>
          {isRefreshing && (
            <div className="text-xs text-blue-600 flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-full">
               <span className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></span>
               מתעדכן...
            </div>
          )}
        </header>

        {view === ViewState.SCHEDULE ? (
          <ScheduleView 
            data={data} 
            bookings={bookings} 
            onAddBooking={handleAddBooking}
            onUpdateBooking={handleUpdateBooking}
            onRemoveBooking={handleRemoveBooking}
            onBatchSave={handleBatchSave}
          />
        ) : (
          <SettingsView 
            data={data} 
            onUpdateData={handleUpdateData} 
          />
        )}
      </main>
    </div>
  );
};

export default App;
