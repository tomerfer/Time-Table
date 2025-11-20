import React, { useState, useEffect } from 'react';
import { AppData, SimpleItem, HourItem } from '../types';
import { ConfirmModal } from './ConfirmModal';
import { initSchema } from '../services/storageService';

interface SettingsViewProps {
  data: AppData;
  onUpdateData: (newData: AppData) => void;
}

type TabType = 'teachers' | 'fields' | 'classes' | 'groups' | 'hours' | 'database';

export const SettingsView: React.FC<SettingsViewProps> = ({ data, onUpdateData }) => {
  const [activeTab, setActiveTab] = useState<TabType>('teachers');
  const [newItemName, setNewItemName] = useState('');
  const [newHourStart, setNewHourStart] = useState('');
  const [newHourEnd, setNewHourEnd] = useState('');
  
  // Database Settings State
  const [dbUrl, setDbUrl] = useState('');
  const [isDbConnected, setIsDbConnected] = useState(false);
  const [dbStatus, setDbStatus] = useState('');

  // Confirmation State
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: string | null }>({ 
    isOpen: false, 
    id: null 
  });

  useEffect(() => {
    const storedUrl = localStorage.getItem('neon_db_url');
    if (storedUrl) {
        setDbUrl(storedUrl);
        setIsDbConnected(true);
    }
  }, []);

  const handleAddItem = () => {
    if (!newItemName.trim()) return;

    const id = Date.now().toString();
    const newData = { ...data };

    if (activeTab === 'hours') {
      if (!newHourStart || !newHourEnd) return;
      const newHour: HourItem = {
        id,
        name: newItemName,
        start: newHourStart,
        end: newHourEnd
      };
      newData.hours = [...newData.hours, newHour];
      setNewHourStart('');
      setNewHourEnd('');
    } else {
      const newItem: SimpleItem = { id, name: newItemName };
      // @ts-ignore - accessing dynamic property safe due to strict TabType
      newData[activeTab] = [...newData[activeTab], newItem];
    }

    onUpdateData(newData);
    setNewItemName('');
  };

  const requestDelete = (id: string) => {
    setDeleteConfirm({ isOpen: true, id });
  };

  const executeDelete = () => {
    if (!deleteConfirm.id) return;
    
    const newData = { ...data };
    // @ts-ignore
    newData[activeTab] = newData[activeTab].filter((item: any) => item.id !== deleteConfirm.id);
    onUpdateData(newData);
    setDeleteConfirm({ isOpen: false, id: null });
  };

  const handleSaveDbUrl = async () => {
    if (!dbUrl.trim()) {
        localStorage.removeItem('neon_db_url');
        setIsDbConnected(false);
        setDbStatus('חיבור הוסר. המערכת תחזור לעבוד במצב מקומי/דמו.');
        return;
    }

    if (!dbUrl.startsWith('postgres://') && !dbUrl.startsWith('postgresql://')) {
        setDbStatus('שגיאה: כתובת החיבור חייבת להתחיל ב-postgres://');
        return;
    }

    localStorage.setItem('neon_db_url', dbUrl);
    setDbStatus('בודק חיבור ומאתחל טבלאות...');
    
    try {
        await initSchema();
        setIsDbConnected(true);
        setDbStatus('החיבור הצליח! הטבלאות מוכנות. נא לרענן את הדף כדי לטעון נתונים מהמסד.');
    } catch (e: any) {
        console.error(e);
        setIsDbConnected(false);
        setDbStatus(`שגיאה בחיבור: ${e.message}`);
    }
  };

  const tabs = [
    { id: 'teachers', label: 'מורים' },
    { id: 'fields', label: 'אולמות/מגרשים' },
    { id: 'classes', label: 'כיתות' },
    { id: 'groups', label: 'קבוצות' },
    { id: 'hours', label: 'שעות' },
    { id: 'database', label: 'חיבור למסד נתונים' },
  ];

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 min-h-[600px] flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Tabs Header */}
      <div className="flex border-b overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as TabType)}
            className={`px-6 py-4 text-sm font-medium whitespace-nowrap transition-colors relative
              ${activeTab === tab.id 
                ? 'text-blue-600 bg-blue-50' 
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }
            `}
          >
            {tab.label}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-6 flex-1">
        <div className="max-w-2xl mx-auto">
          
          {activeTab === 'database' ? (
            <div className="space-y-6">
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                    <h3 className="font-bold text-blue-900 mb-2">חיבור ל-Neon Database</h3>
                    <p className="text-sm text-blue-800 mb-4">
                        הזן את מחרוזת החיבור (Connection String) מהדשבורד של Neon כדי לשמור את הנתונים בענן.
                    </p>
                    <div className="space-y-3">
                        <label className="block text-sm font-medium text-gray-700">Connection String</label>
                        <input 
                            type="password"
                            value={dbUrl}
                            onChange={(e) => setDbUrl(e.target.value)}
                            placeholder="postgres://user:password@..."
                            className="w-full p-3 border border-gray-300 rounded-md font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                        <button 
                            onClick={handleSaveDbUrl}
                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium"
                        >
                            שמור והתחבר
                        </button>
                    </div>
                    {dbStatus && (
                        <div className={`mt-4 p-3 rounded text-sm ${dbStatus.includes('שגיאה') ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-800'}`}>
                            {dbStatus}
                        </div>
                    )}
                </div>
                
                <div className="text-xs text-gray-500 p-4 border rounded bg-gray-50">
                    <p>הערה: מחרוזת החיבור נשמרת באופן מקומי בדפדפן שלך. וודא שאתה משתמש במכשיר בטוח.</p>
                </div>
            </div>
          ) : (
            <>
              {/* Add Form */}
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mb-6 flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-xs font-semibold text-gray-500 mb-1">
                    {activeTab === 'hours' ? 'שם השיעור' : 'שם הפריט'}
                  </label>
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    className="w-full border border-gray-300 rounded-md p-2 focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="הזן ערך..."
                  />
                </div>

                {activeTab === 'hours' && (
                  <>
                    <div className="w-full sm:w-24">
                      <label className="block text-xs font-semibold text-gray-500 mb-1">התחלה</label>
                      <input
                        type="time"
                        value={newHourStart}
                        onChange={(e) => setNewHourStart(e.target.value)}
                        className="w-full border border-gray-300 rounded-md p-2 focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <div className="w-full sm:w-24">
                      <label className="block text-xs font-semibold text-gray-500 mb-1">סיום</label>
                      <input
                        type="time"
                        value={newHourEnd}
                        onChange={(e) => setNewHourEnd(e.target.value)}
                        className="w-full border border-gray-300 rounded-md p-2 focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  </>
                )}

                <button
                  onClick={handleAddItem}
                  className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors shadow-sm font-medium"
                >
                  הוסף
                </button>
              </div>

              {/* List */}
              <div className="space-y-2">
                {/* @ts-ignore */}
                {data[activeTab].length === 0 && (
                  <p className="text-center text-gray-400 py-8">אין פריטים ברשימה זו.</p>
                )}
                {/* @ts-ignore */}
                {data[activeTab].map((item: any) => (
                  <div 
                    key={item.id} 
                    className="flex items-center justify-between p-3 bg-white border border-gray-100 rounded-md shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                      <span className="font-medium text-gray-800">{item.name}</span>
                      {activeTab === 'hours' && (
                        <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                          {item.start} - {item.end}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => requestDelete(item.id)}
                      className="text-red-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-md transition-colors"
                      title="מחק"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <ConfirmModal 
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null })}
        onConfirm={executeDelete}
        title="מחיקת פריט"
        message="האם אתה בטוח שברצונך למחוק פריט זה? הפעולה אינה הפיכה."
        confirmText="מחק"
        isDanger={true}
      />
    </div>
  );
};