import React, { useState, useMemo, useEffect } from 'react';
import { AppData, Booking } from '../types';
import { DAYS } from '../constants';
import { validateBooking } from '../services/storageService';
import { Modal } from './Modal';
import { ConfirmModal } from './ConfirmModal';
import { getStartOfWeek, addDays, addWeeks, formatDateISO, formatDateHebrew, getWeekDateRange } from '../utils/dateUtils';

interface ScheduleViewProps {
  data: AppData;
  bookings: Booking[];
  onAddBooking: (booking: Booking) => void;
  onUpdateBooking: (booking: Booking) => void;
  onRemoveBooking: (id: string) => void;
  onBatchSave: (bookings: Booking[]) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({ 
  data, 
  bookings, 
  onAddBooking,
  onUpdateBooking,
  onRemoveBooking,
  onBatchSave
}) => {
  // Date State
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Filter State
  const [teacherFilter, setTeacherFilter] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  
  // Confirmation State
  const [confirmAction, setConfirmAction] = useState<{
    isOpen: boolean;
    type: 'save' | 'delete' | 'copy';
    onConfirm: () => void;
    message: string;
  }>({ isOpen: false, type: 'save', onConfirm: () => {}, message: '' });

  // Selection State
  const [selectedSlot, setSelectedSlot] = useState<{ date: string; hourId: string; dayIndex: number } | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  // Form State
  const [formFieldId, setFormFieldId] = useState('');
  const [formClassId, setFormClassId] = useState('');
  const [formGroupId, setFormGroupId] = useState('');
  const [formTeacherId, setFormTeacherId] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Temporary state for batch copy result
  const [pendingBatchBookings, setPendingBatchBookings] = useState<Booking[]>([]);

  // Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not navigate if modals are open
      if (isModalOpen || confirmAction.isOpen) return;

      // Do not navigate if focus is on an input (though there are none in the main grid)
      const target = e.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;

      if (e.key === 'ArrowRight') {
        // Next week
        setCurrentDate(d => addWeeks(d, 1));
      } else if (e.key === 'ArrowLeft') {
        // Previous week
        setCurrentDate(d => addWeeks(d, -1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, confirmAction.isOpen]);

  // Computed Dates
  const weekStart = useMemo(() => getStartOfWeek(currentDate), [currentDate]);
  
  const weekDays = useMemo(() => {
    return DAYS.map((day) => {
      const date = addDays(weekStart, day.index);
      return {
        ...day,
        date,
        dateStr: formatDateISO(date),
        displayDate: formatDateHebrew(date)
      };
    });
  }, [weekStart]);

  // Filter Bookings for current week (across ALL fields) with optional teacher filter
  const currentWeekBookings = useMemo(() => {
    const startStr = formatDateISO(weekDays[0].date);
    const endStr = formatDateISO(weekDays[weekDays.length - 1].date);
    return bookings.filter(b => {
      const inDateRange = b.date >= startStr && b.date <= endStr;
      const teacherMatch = teacherFilter ? b.teacherId === teacherFilter : true;
      return inDateRange && teacherMatch;
    });
  }, [bookings, weekDays, teacherFilter]);

  const handleNewBooking = (dateStr: string, hourId: string, dayIndex: number) => {
    setModalMode('create');
    setSelectedBookingId(null);
    setSelectedSlot({ date: dateStr, hourId, dayIndex });
    
    // Reset Form
    setFormFieldId('');
    setFormClassId('');
    setFormGroupId('');
    // If filter is active, pre-select the teacher
    setFormTeacherId(teacherFilter || '');
    
    setError(null);
    setIsModalOpen(true);
  };

  const handleEditBooking = (booking: Booking) => {
    setModalMode('edit');
    setSelectedBookingId(booking.id);
    setSelectedSlot({ 
      date: booking.date, 
      hourId: booking.hourId, 
      dayIndex: booking.dayIndex !== undefined ? booking.dayIndex : 0 
    });

    // Fill Form
    setFormFieldId(booking.fieldId);
    setFormClassId(booking.classId);
    setFormGroupId(booking.groupId);
    setFormTeacherId(booking.teacherId);

    setError(null);
    setIsModalOpen(true);
  };

  const validateAndPrepare = () => {
    if (!selectedSlot) return null;
    if (!formFieldId || !formClassId || !formGroupId || !formTeacherId) {
      setError('נא למלא את כל השדות, כולל בחירת אולם');
      return null;
    }

    const newBookingData: Omit<Booking, 'id'> = {
      date: selectedSlot.date,
      dayIndex: selectedSlot.dayIndex,
      hourId: selectedSlot.hourId,
      fieldId: formFieldId,
      classId: formClassId,
      groupId: formGroupId,
      teacherId: formTeacherId
    };

    const validation = validateBooking(newBookingData, bookings, selectedBookingId || undefined);

    if (!validation.isValid) {
      setError(validation.error || 'שגיאה בשמירת הנתונים');
      return null;
    }

    return newBookingData;
  };

  const handleSaveRequest = () => {
    const data = validateAndPrepare();
    if (!data) return;

    setConfirmAction({
      isOpen: true,
      type: 'save',
      message: modalMode === 'create' 
        ? 'האם ברצונך לשמור שיבוץ זה?' 
        : 'האם ברצונך לעדכן את השיבוץ הקיים?',
      onConfirm: () => executeSave(data)
    });
  };

  const handleDeleteRequest = () => {
    if (!selectedBookingId) return;
    setConfirmAction({
      isOpen: true,
      type: 'delete',
      message: 'האם ברצונך למחוק שיבוץ זה? פעולה זו אינה הפיכה.',
      onConfirm: () => executeDelete()
    });
  };

  const handleCopyPreviousWeek = () => {
    // 1. Identify Previous Week Range
    const prevWeekStart = addWeeks(weekStart, -1);
    const prevWeekDays = DAYS.map(d => formatDateISO(addDays(prevWeekStart, d.index)));
    const startStr = prevWeekDays[0];
    const endStr = prevWeekDays[prevWeekDays.length - 1];

    // 2. Find bookings in that range
    const prevBookings = bookings.filter(b => b.date >= startStr && b.date <= endStr);

    if (prevBookings.length === 0) {
      alert("לא נמצאו שיבוצים בשבוע שעבר.");
      return;
    }

    // 3. Prepare new bookings with +7 days
    const validNewBookings: Booking[] = [];
    let skippedCount = 0;

    prevBookings.forEach((booking, index) => {
      // Calculate new date
      const oldDate = new Date(booking.date);
      const newDate = addDays(oldDate, 7);
      const newDateStr = formatDateISO(newDate);

      // Create new booking object
      const newBooking: Booking = {
        ...booking,
        id: (Date.now() + index).toString(), // Unique ID
        date: newDateStr
      };

      // 4. Validate against CURRENT week existing bookings
      // We check against 'bookings' (which contains current week data) 
      // AND 'validNewBookings' (to prevent conflicts within the new batch if source had dupes, though unlikely)
      const validation = validateBooking(newBooking, bookings);
      
      if (validation.isValid) {
        validNewBookings.push(newBooking);
      } else {
        skippedCount++;
      }
    });

    if (validNewBookings.length === 0) {
      alert(`לא ניתן להעתיק שיבוצים. כל ${skippedCount} השיבוצים מתנגשים עם שיבוצים קיימים בשבוע הנוכחי.`);
      return;
    }

    // 5. Prompt Confirmation
    setPendingBatchBookings(validNewBookings);
    setConfirmAction({
      isOpen: true,
      type: 'copy',
      message: `נמצאו ${prevBookings.length} שיבוצים משבוע שעבר.\n` +
               `${validNewBookings.length} יועתקו בהצלחה לשבוע זה.\n` +
               (skippedCount > 0 ? `${skippedCount} לא יועתקו עקב התנגשויות עם שיבוצים קיימים.\n` : '') +
               `האם להמשיך?`,
      onConfirm: () => {
        onBatchSave(validNewBookings);
      }
    });
  };

  const executeSave = (bookingData: Omit<Booking, 'id'>) => {
    if (modalMode === 'create') {
      const newBooking: Booking = {
        ...bookingData,
        id: Date.now().toString(),
      };
      onAddBooking(newBooking);
    } else if (modalMode === 'edit' && selectedBookingId) {
      const updatedBooking: Booking = {
        ...bookingData,
        id: selectedBookingId,
      };
      onUpdateBooking(updatedBooking);
    }
    setIsModalOpen(false);
  };

  const executeDelete = () => {
    if (selectedBookingId) {
      onRemoveBooking(selectedBookingId);
      setIsModalOpen(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-lg shadow-sm border border-gray-200">
        {/* Week Navigation */}
        <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-lg border border-gray-200">
          <button 
            onClick={() => setCurrentDate(addWeeks(currentDate, -1))}
            className="p-2 hover:bg-white hover:shadow-sm rounded-md transition-all text-gray-600"
            title="שבוע קודם"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 transform rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button 
            onClick={() => setCurrentDate(new Date())}
            className="px-4 py-1 text-sm font-medium text-gray-700 hover:bg-white hover:shadow-sm rounded-md transition-all"
          >
            היום
          </button>
          <span className="px-4 font-bold text-blue-800 min-w-[140px] text-center text-sm">
            {getWeekDateRange(weekStart)}
          </span>
          <button 
            onClick={() => setCurrentDate(addWeeks(currentDate, 1))}
            className="p-2 hover:bg-white hover:shadow-sm rounded-md transition-all text-gray-600"
            title="שבוע הבא"
          >
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        </div>

        {/* Actions & Filter */}
        <div className="flex items-center gap-3">
          {/* Teacher Filter */}
          <div className="relative group">
            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none text-gray-500">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
            </div>
            <select
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className={`appearance-none pr-8 pl-4 py-2 rounded-lg border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors
                ${teacherFilter ? 'bg-blue-50 border-blue-200 text-blue-800' : 'bg-white border-gray-300 text-gray-700'}
              `}
            >
              <option value="">כל המורים</option>
              {data.teachers.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

           <button 
            onClick={handleCopyPreviousWeek}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
            title="העתק שיבוצים משבוע שעבר לשבוע זה"
          >
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
            </svg>
            <span className="hidden sm:inline">העתק משבוע שעבר</span>
            <span className="sm:hidden">העתק</span>
          </button>
        </div>
      </div>

      {/* Schedule Matrix */}
      <div className="overflow-x-auto rounded-lg shadow border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 table-fixed">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-24 sticky right-0 bg-gray-50 z-10 border-l">
                שעה
              </th>
              {weekDays.map(day => (
                <th key={day.index} className="px-2 py-3 text-center text-gray-700 border-l min-w-[160px]">
                  <div className="text-sm font-bold">{day.name}</div>
                  <div className="text-xs text-gray-500 font-normal mt-1">{day.displayDate}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data.hours.map((hour) => (
              <tr key={hour.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 text-sm font-medium text-gray-900 sticky right-0 bg-white z-10 border-l shadow-[4px_0_8px_-4px_rgba(0,0,0,0.05)]">
                  <div className="flex flex-col">
                    <span>{hour.name}</span>
                    <span className="text-xs text-gray-500 font-normal">{hour.start} - {hour.end}</span>
                  </div>
                </td>
                {weekDays.map((day) => {
                  const slotBookings = currentWeekBookings.filter(
                     b => b.date === day.dateStr && b.hourId === hour.id
                  );
                  
                  return (
                    <td 
                      key={`${day.dateStr}-${hour.id}`} 
                      className="px-2 py-2 border-l align-top h-32 relative group hover:bg-gray-100 transition-colors"
                      onClick={() => handleNewBooking(day.dateStr, hour.id, day.index)}
                    >
                      <div className="flex flex-col gap-2 h-full">
                        {slotBookings.map(booking => {
                          const fieldName = data.fields.find(f => f.id === booking.fieldId)?.name || '?';
                          const cls = data.classes.find(c => c.id === booking.classId)?.name || '?';
                          const grp = data.groups.find(g => g.id === booking.groupId)?.name || '?';
                          const tch = data.teachers.find(t => t.id === booking.teacherId)?.name || '?';

                          return (
                            <div 
                              key={booking.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditBooking(booking);
                              }}
                              className="bg-white border border-blue-200 shadow-sm rounded p-1.5 text-xs cursor-pointer hover:shadow-md hover:border-blue-400 transition-all"
                            >
                              <div className="font-bold text-blue-700 border-b border-blue-50 pb-1 mb-1">{fieldName}</div>
                              <div className="text-gray-800 font-medium">{cls} - {grp}</div>
                              <div className="text-gray-500 truncate text-[10px]">{tch}</div>
                            </div>
                          );
                        })}
                        
                        {/* Add Button Placeholder - Shows on hover or if empty */}
                        <div className={`flex-1 flex items-end justify-center ${slotBookings.length > 0 ? 'opacity-0 group-hover:opacity-100' : 'opacity-50'}`}>
                          <div className="w-full text-center py-1 rounded hover:bg-blue-50 text-blue-300 hover:text-blue-600 transition-colors cursor-pointer">
                            +
                          </div>
                        </div>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Booking Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={modalMode === 'create' ? 'שיבוץ חדש' : 'עריכת שיבוץ'}
      >
        <div className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 text-sm rounded-md border border-red-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {/* Field Selector - NEW */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">אולם/מגרש</label>
              <select
                value={formFieldId}
                onChange={(e) => setFormFieldId(e.target.value)}
                className="w-full rounded-md border border-gray-300 p-2 focus:ring-2 focus:ring-blue-500 outline-none bg-blue-50"
              >
                <option value="">בחר אולם...</option>
                {data.fields.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">מורה</label>
              <select
                value={formTeacherId}
                onChange={(e) => setFormTeacherId(e.target.value)}
                className="w-full rounded-md border border-gray-300 p-2 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">בחר מורה...</option>
                {data.teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">כיתה</label>
              <select
                value={formClassId}
                onChange={(e) => setFormClassId(e.target.value)}
                className="w-full rounded-md border border-gray-300 p-2 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">בחר כיתה...</option>
                {data.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">קבוצה</label>
              <select
                value={formGroupId}
                onChange={(e) => setFormGroupId(e.target.value)}
                className="w-full rounded-md border border-gray-300 p-2 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">בחר קבוצה...</option>
                {data.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
          </div>

          <div className="pt-6 flex justify-between items-center border-t mt-4">
            {modalMode === 'edit' ? (
              <button 
                onClick={handleDeleteRequest}
                className="px-4 py-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors text-sm font-medium"
              >
                מחק שיבוץ
              </button>
            ) : (
              <div></div> // Spacer
            )}
            
            <div className="flex gap-2">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
              >
                ביטול
              </button>
              <button 
                onClick={handleSaveRequest}
                className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-sm transition-colors"
              >
                {modalMode === 'create' ? 'שמור' : 'עדכן'}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmAction.isOpen}
        onClose={() => setConfirmAction({ ...confirmAction, isOpen: false })}
        onConfirm={() => {
          // Execute the stored callback for the specific action
          if (confirmAction.onConfirm) confirmAction.onConfirm();
        }}
        title={confirmAction.type === 'save' ? 'אישור שמירה' : (confirmAction.type === 'copy' ? 'אישור העתקה' : 'אישור מחיקה')}
        message={confirmAction.message}
        isDanger={confirmAction.type === 'delete'}
        confirmText={confirmAction.type === 'delete' ? 'מחק' : 'אשר'}
      />
    </div>
  );
};
