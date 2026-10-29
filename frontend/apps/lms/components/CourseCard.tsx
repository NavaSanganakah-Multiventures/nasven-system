'use client';

import React from 'react';
import Image from 'next/image';
import { Star, Clock, Users, PlayCircle, BookOpen, CheckCircle } from 'lucide-react';
import { Course } from '@/lib/lmsData';

interface CourseCardProps {
  course: Course;
  onOpenViewer: (course: Course) => void;
}

export const CourseCard: React.FC<CourseCardProps> = ({ course, onOpenViewer }) => {
  return (
    <div className="group rounded-2xl bg-slate-900/60 border border-slate-800/80 hover:border-amber-500/30 overflow-hidden transition-all duration-300 hover:shadow-xl hover:shadow-amber-500/5 flex flex-col justify-between">
      <div>
        {/* Course Thumbnail & Badges */}
        <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
          <Image
            src={course.thumbnail}
            alt={course.title}
            fill
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060913] via-transparent to-black/30" />

          {/* Category & Difficulty Tag */}
          <div className="absolute top-3 left-3 flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded-md text-[10px] font-semibold bg-amber-500/90 text-slate-950 backdrop-blur-md shadow-sm">
              {course.category}
            </span>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-900/80 text-slate-300 border border-slate-700/60 backdrop-blur-md">
              {course.difficulty}
            </span>
          </div>

          {/* Rating */}
          <div className="absolute top-3 right-3 flex items-center space-x-1 px-2 py-0.5 rounded-md bg-slate-950/80 border border-slate-800 text-amber-400 text-xs">
            <Star className="w-3.5 h-3.5 fill-amber-400" />
            <span className="font-semibold">{course.rating}</span>
          </div>

          {/* Quick Play Icon Overlay */}
          <button
            onClick={() => onOpenViewer(course)}
            className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40 cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/40 transform group-hover:scale-110 transition-transform">
              <PlayCircle className="w-7 h-7 fill-slate-950 text-amber-500" />
            </div>
          </button>
        </div>

        {/* Course Content Info */}
        <div className="p-5">
          <div className="flex items-center space-x-4 text-xs text-slate-400 mb-2">
            <span className="flex items-center space-x-1">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>{course.totalHours} घण्टे</span>
            </span>
            <span className="flex items-center space-x-1">
              <Users className="w-3.5 h-3.5 text-sky-400" />
              <span>{course.enrolledStudents.toLocaleString()} साधक</span>
            </span>
          </div>

          <h3 className="text-base font-semibold text-slate-100 group-hover:text-amber-300 transition line-clamp-1">
            {course.title}
          </h3>
          <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
            {course.subtitle}
          </p>

          <div className="mt-3 flex items-center space-x-2 text-xs text-slate-400">
            <div className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] text-amber-400 font-bold border border-slate-700">
              {course.instructor.charAt(0)}
            </div>
            <span className="text-slate-300 truncate">{course.instructor}</span>
          </div>
        </div>
      </div>

      {/* Progress Bar & Actions */}
      <div className="p-5 pt-0 border-t border-slate-800/40">
        <div className="mt-4">
          <div className="flex justify-between text-xs text-slate-400 mb-1.5">
            <span className="flex items-center space-x-1">
              <CheckCircle className="w-3 h-3 text-emerald-400" />
              <span>प्रगति (Progress)</span>
            </span>
            <span className="font-semibold text-amber-400">{course.progressPercent}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full transition-all duration-500"
              style={{ width: `${course.progressPercent}%` }}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center space-x-2">
          <button
            onClick={() => onOpenViewer(course)}
            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-semibold text-xs flex items-center justify-center space-x-1.5 transition shadow-sm shadow-amber-500/20 cursor-pointer"
          >
            <PlayCircle className="w-4 h-4" />
            <span>स्वाध्याय जारी रखें</span>
          </button>
        </div>
      </div>
    </div>
  );
};
