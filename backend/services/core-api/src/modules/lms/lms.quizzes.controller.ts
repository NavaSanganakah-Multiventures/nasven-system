/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Quizzes & Assessments Controller
 * Tests, Automatic Scoring, Instant Pass/Fail & Gyan XP Awards
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsQuizzesController {
  public static async listQuizzes(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const courseId = c.req.query('course_id');

    try {
      let query = 'SELECT * FROM lms_quizzes WHERE org_id = $1';
      const params: any[] = [orgId];

      if (courseId) {
        params.push(courseId);
        query += ` AND course_id = $${params.length}`;
      }
      query += ' ORDER BY created_at DESC';

      const res = await db.query(query, params);
      return c.json({ success: true, data: { total: res.rows.length, quizzes: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_QUIZZES_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createQuiz(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.title || !body.questions || !Array.isArray(body.questions)) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title and questions array required' } }, 400);
    }

    const quizId = `qiz_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = body.workspaceId || 'ws_default';
    const totalQuestions = body.questions.length;

    try {
      const res = await db.query(
        `INSERT INTO lms_quizzes (quiz_id, course_id, module_id, org_id, workspace_id, title, instructions, duration_minutes, total_questions, passing_percentage, reward_xp)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        [
          quizId, body.courseId || null, body.moduleId || null, orgId, workspaceId, body.title,
          body.instructions || null, Number(body.durationMinutes || 20), totalQuestions,
          Number(body.passingPercentage || 60), Number(body.rewardXp || 100),
        ]
      );

      // Insert Questions
      for (let i = 0; i < body.questions.length; i++) {
        const q = body.questions[i];
        const qId = `qst_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`;
        await db.query(
          `INSERT INTO lms_quiz_questions (question_id, quiz_id, question_text, question_type, options, correct_option_ids, explanation, points, order_index)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            qId, quizId, q.questionText, q.questionType || 'single_choice',
            JSON.stringify(q.options || []), JSON.stringify(q.correctOptionIds || []),
            q.explanation || null, Number(q.points || 10), i + 1,
          ]
        );
      }

      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_QUIZ_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getQuiz(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const quizId = c.req.param('quiz_id') || '';

    try {
      const quizRes = await db.query(
        'SELECT * FROM lms_quizzes WHERE org_id = $1 AND quiz_id = $2',
        [orgId, quizId]
      );
      if (quizRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Quiz not found' } }, 404);
      }

      const questionsRes = await db.query(
        'SELECT question_id, quiz_id, question_text, question_type, options, points, order_index FROM lms_quiz_questions WHERE quiz_id = $1 ORDER BY order_index ASC',
        [quizId]
      );

      return c.json({
        success: true,
        data: {
          ...quizRes.rows[0],
          questions: questionsRes.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_QUIZ_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async submitAttempt(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const quizId = c.req.param('quiz_id') || '';
    const body = await c.req.json();
    const answers: Record<string, string[]> = body.answers || {};

    try {
      const quizRes = await db.query('SELECT * FROM lms_quizzes WHERE quiz_id = $1', [quizId]);
      if (quizRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Quiz not found' } }, 404);
      }
      const quiz = quizRes.rows[0];

      const questionsRes = await db.query('SELECT * FROM lms_quiz_questions WHERE quiz_id = $1', [quizId]);
      let totalPointsPossible = 0;
      let scoreObtained = 0;

      for (const q of questionsRes.rows) {
        const pts = Number(q.points || 10);
        totalPointsPossible += pts;
        const correctIds = Array.isArray(q.correct_option_ids) ? q.correct_option_ids : [];
        const submitted = answers[q.question_id] || [];

        const isCorrect =
          correctIds.length === submitted.length &&
          correctIds.every((id: string) => submitted.includes(id));

        if (isCorrect) {
          scoreObtained += pts;
        }
      }

      const percentage = totalPointsPossible > 0
        ? Number(((scoreObtained / totalPointsPossible) * 100).toFixed(2))
        : 0;
      const isPassed = percentage >= Number(quiz.passing_percentage);
      const xpAwarded = isPassed ? Number(quiz.reward_xp) : 0;
      const attemptId = `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      const attemptRes = await db.query(
        `INSERT INTO lms_quiz_attempts (
           attempt_id, quiz_id, student_id, org_id, workspace_id,
           score_obtained, percentage, is_passed, xp_awarded, submitted_answers, time_taken_seconds
         ) VALUES ($1, $2, $3, $4, 'ws_default', $5, $6, $7, $8, $9, $10) RETURNING *`,
        [attemptId, quizId, studentId, orgId, scoreObtained, percentage, isPassed, xpAwarded, JSON.stringify(answers), Number(body.timeTakenSeconds || 0)]
      );

      // Award XP to Gamification Profile if passed
      if (xpAwarded > 0) {
        await db.query(
          `UPDATE lms_gamification_profiles SET gyan_points = gyan_points + $1, total_quizzes_solved = total_quizzes_solved + 1 WHERE student_id = $2`,
          [xpAwarded, studentId]
        );
      }

      return c.json({ success: true, data: attemptRes.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ATTEMPT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
