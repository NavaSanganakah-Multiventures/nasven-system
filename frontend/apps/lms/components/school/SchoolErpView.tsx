'use client';

import React, { useState } from 'react';
import { CalendarDays, Megaphone, ClipboardList, Award, Users } from 'lucide-react';
import { SchoolBatchesView } from './SchoolBatchesView';
import { AttendancePanel } from './AttendancePanel';
import { TimetablePanel } from './TimetablePanel';
import { GradesPanel } from './GradesPanel';
import { NoticesPanel } from './NoticesPanel';
import { ScholarRegisterPanel } from './ScholarRegisterPanel';

/** विद्यालय प्रबंधन (School ERP) — Batches, Attendance, Timetable, Grades, Notices, Scholar Register */
export function SchoolErpView({ isManager }: { isManager: boolean }) {
  const [subTab, setSubTab] = useState('batches');

  const tabs = [
    { id: 'batches', label: 'कक्षाएँ', icon: ClipboardList },
    { id: 'scholars', label: 'दाखिल-खारिज पंजी', icon: Users },
    { id: 'attendance', label: 'उपस्थिति', icon: CalendarDays },
    { id: 'timetable', label: 'समय-सारणी', icon: CalendarDays },
    { id: 'grades', label: 'अंक / रिपोर्ट', icon: Award },
    { id: 'notices', label: 'सूचना-पट्ट', icon: Megaphone },
  ];

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/80 to-emerald-950/20 border border-slate-800">
        <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
          विद्यालय प्रबंधन प्रणाली
        </span>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 mt-2 font-serif">School ERP — एक ही स्थान पर सारे रिकॉर्ड</h1>
        <p className="text-xs text-slate-400 mt-1">
          कक्षाएँ, छात्र, उपस्थिति, समय-सारणी, अंक एवं सूचनाएँ — सब इसी संस्था (org) के अंतर्गत, पूर्णतः पृथक।
        </p>
      </div>

      <div className="flex space-x-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'batches' && <SchoolBatchesView isManager={isManager} />}
      {subTab === 'scholars' && <ScholarRegisterPanel isManager={isManager} />}
      {subTab === 'attendance' && <AttendancePanel isManager={isManager} />}
      {subTab === 'timetable' && <TimetablePanel isManager={isManager} />}
      {subTab === 'grades' && <GradesPanel isManager={isManager} />}
      {subTab === 'notices' && <NoticesPanel isManager={isManager} />}
    </div>
  );
}