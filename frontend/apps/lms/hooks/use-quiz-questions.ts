'use client';

import { useEffect, useState } from 'react';
import { QuizQuestion } from '@/lib/lmsData';
import { lmsAPI } from '@/lib/api';

/**
 * Loads the first published quiz from the sovereign backend and maps its
 * rows into the frontend QuizQuestion shape. Returns empty list when none.
 */
export function useQuizQuestions(): { questions: QuizQuestion[]; loading: boolean } {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    (async () => {
      const res = await lmsAPI.getQuizzes();
      if (ignore) return;
      if (res.success && Array.isArray(res.data?.quizzes) && res.data.quizzes.length > 0) {
        const quiz = res.data.quizzes[0];
        const mapped = (quiz.questions || []).map((q: any, i: number) => ({
          id: Number(q.order_index ?? i + 1),
          question: q.question_text || 'प्रश्न',
          options: Array.isArray(q.options) ? q.options : [],
          correctIndex: Array.isArray(q.correct_option_ids) ? Number(q.correct_option_ids[0]) : 0,
          explanation: q.explanation || '',
        }));
        setQuestions(mapped);
      }
      setLoading(false);
    })();
    return () => {
      ignore = true;
    };
  }, []);

  return { questions, loading };
}