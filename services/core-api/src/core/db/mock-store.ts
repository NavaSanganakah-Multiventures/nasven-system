/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-Memory Mock Database Store for Offline & Sandboxed Dev Environments
 * Provides zero-external-network execution of all core SQL queries.
 */

interface MockQueryResult {
  rows: any[];
  rowCount: number;
  command: string;
}

export class MockDatabaseStore {
  private static instance: MockDatabaseStore;
  private tables: Map<string, Map<string, any>> = new Map();

  private constructor() {
    this.seedDefaults();
  }

  public static getInstance(): MockDatabaseStore {
    if (!MockDatabaseStore.instance) {
      MockDatabaseStore.instance = new MockDatabaseStore();
    }
    return MockDatabaseStore.instance;
  }

  private seedDefaults() {
    const orgs = this.getTable('organizations');
    orgs.set('default_org', {
      id: 'default_org',
      name: 'Default Workspace',
      slug: 'default-workspace',
      org_type: 'BUSINESS',
      terminology_config: { course: 'Course', instructor: 'Instructor', student: 'Student' },
      created_at: new Date().toISOString(),
    });
  }

  public getTable(name: string): Map<string, any> {
    const norm = name.toLowerCase().trim();
    if (!this.tables.has(norm)) {
      this.tables.set(norm, new Map());
    }
    return this.tables.get(norm)!;
  }

  public execute(sql: string, params: any[] = []): MockQueryResult {
    const cleanSql = sql.trim().replace(/\s+/g, ' ');
    const upper = cleanSql.toUpperCase();

    if (upper === 'BEGIN' || upper === 'COMMIT' || upper === 'ROLLBACK') {
      return { rows: [], rowCount: 0, command: upper };
    }
    if (upper.startsWith('CREATE TABLE')) {
      return { rows: [], rowCount: 0, command: 'CREATE' };
    }
    if (upper.includes('SELECT 1')) {
      return { rows: [{ ping: 1 }], rowCount: 1, command: 'SELECT' };
    }

    if (upper.startsWith('INSERT INTO')) {
      return this.handleInsert(cleanSql, params);
    }
    if (upper.startsWith('SELECT')) {
      return this.handleSelect(cleanSql, params);
    }
    if (upper.startsWith('UPDATE')) {
      return this.handleUpdate(cleanSql, params);
    }
    if (upper.startsWith('DELETE')) {
      return this.handleDelete(cleanSql, params);
    }

    return { rows: [], rowCount: 0, command: 'OK' };
  }

  private handleInsert(sql: string, params: any[]): MockQueryResult {
    const match = sql.match(/INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i);
    if (!match) return { rows: [], rowCount: 0, command: 'INSERT' };

    const tableName = match[1].toLowerCase();
    const cols = match[2].split(',').map((c) => c.trim().toLowerCase());
    const valPlaceholders = match[3].split(',').map((v) => v.trim());
    const table = this.getTable(tableName);

    const record: Record<string, any> = {
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let pIdx = 0;
    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];
      const ph = valPlaceholders[i] || '';
      if (ph.includes('$')) {
        let val = params[pIdx++];
        if (typeof val === 'string' && (val.startsWith('{') || val.startsWith('['))) {
          try { val = JSON.parse(val); } catch { /* ignore */ }
        }
        record[col] = val;
      } else if (ph.toUpperCase().includes('TRUE')) {
        record[col] = true;
      } else if (ph.toUpperCase().includes('FALSE')) {
        record[col] = false;
      } else if (ph.toUpperCase().includes('CURRENT_TIMESTAMP')) {
        record[col] = new Date().toISOString();
      } else {
        record[col] = ph.replace(/['":]/g, '').trim();
      }
    }

    const idKey = this.getIdKey(tableName, record);
    const primaryId = record[idKey] || record.id || `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    record[idKey] = primaryId;
    if (!record.id) record.id = primaryId;

    // Handle ON CONFLICT
    if (sql.toUpperCase().includes('ON CONFLICT')) {
      const conflictRecord = this.findConflictRecord(tableName, record);
      if (conflictRecord) {
        Object.assign(conflictRecord, record);
        conflictRecord.updated_at = new Date().toISOString();
        return { rows: [conflictRecord], rowCount: 1, command: 'INSERT' };
      }
    }

    table.set(String(primaryId), record);
    return { rows: [record], rowCount: 1, command: 'INSERT' };
  }

  private handleSelect(sql: string, params: any[]): MockQueryResult {
    const fromMatch = sql.match(/FROM\s+(\w+)(?:\s+(\w+))?/i);
    if (!fromMatch) return { rows: [], rowCount: 0, command: 'SELECT' };

    const tableName = fromMatch[1].toLowerCase();
    const table = this.getTable(tableName);
    let allRows = Array.from(table.values());

    // Join resolution
    if (sql.toUpperCase().includes('JOIN USERS')) {
      const usersTable = this.getTable('users');
      allRows = allRows.map((r) => {
        const u = usersTable.get(String(r.user_id || r.student_id));
        return { ...r, email: u?.email, full_name: u?.full_name, phone: u?.phone };
      });
    }
    if (sql.toUpperCase().includes('JOIN LMS_COURSES')) {
      const coursesTable = this.getTable('lms_courses');
      allRows = allRows.map((r) => {
        const c = coursesTable.get(String(r.course_id));
        return { ...r, course_title: c?.title, thumbnail_url: c?.thumbnail_url, instructor_name: c?.instructor_name, total_lessons_count: c?.total_lessons_count || 0 };
      });
    }

    // Filter by params
    const filtered = allRows.filter((r) => {
      if (sql.includes('is_deleted = FALSE') && r.is_deleted === true) return false;
      for (let i = 0; i < params.length; i++) {
        const p = params[i];
        const pIdx = i + 1;
        // Skip limit and offset parameters from column value matching
        if (sql.includes(`LIMIT $${pIdx}`) || sql.includes(`OFFSET $${pIdx}`)) {
          continue;
        }
        if (typeof p === 'string' || typeof p === 'number' || typeof p === 'boolean') {
          const vals = Object.values(r);
          const hasMatch = vals.some((v) => v === p || String(v) === String(p));
          if (!hasMatch) return false;
        }
      }
      return true;
    });

    if (sql.toUpperCase().includes('COUNT(*)')) {
      return { rows: [{ count: filtered.length }], rowCount: 1, command: 'SELECT' };
    }

    return { rows: filtered, rowCount: filtered.length, command: 'SELECT' };
  }

  private handleUpdate(sql: string, params: any[]): MockQueryResult {
    const match = sql.match(/UPDATE\s+(\w+)/i);
    if (!match) return { rows: [], rowCount: 0, command: 'UPDATE' };

    const tableName = match[1].toLowerCase();
    const table = this.getTable(tableName);
    const rows = Array.from(table.values());

    const target = rows.find((r) => {
      return params.some((p) => Object.values(r).some((v) => v === p || String(v) === String(p)));
    });

    if (!target) return { rows: [], rowCount: 0, command: 'UPDATE' };

    if (sql.toUpperCase().includes('IS_DELETED = TRUE')) {
      target.is_deleted = true;
      target.deleted_at = new Date().toISOString();
    }
    if (sql.toUpperCase().includes('TOTAL_LESSONS_COUNT + 1')) {
      target.total_lessons_count = (target.total_lessons_count || 0) + 1;
    }
    if (sql.toUpperCase().includes('ENROLLMENT_COUNT + 1')) {
      target.enrollment_count = (target.enrollment_count || 0) + 1;
    }
    if (sql.toUpperCase().includes('ANSWERS_COUNT + 1')) {
      target.answers_count = (target.answers_count || 0) + 1;
    }
    if (sql.toUpperCase().includes('UNLOCKED_BADGES_COUNT + 1')) {
      target.unlocked_badges_count = (target.unlocked_badges_count || 0) + 1;
    }
    if (sql.toUpperCase().includes('TOTAL_QUIZZES_SOLVED + 1')) {
      target.total_quizzes_solved = (target.total_quizzes_solved || 0) + 1;
    }
    if (sql.toUpperCase().includes('IS_ACCEPTED_SOLUTION = TRUE')) {
      target.is_accepted_solution = true;
    }
    if (sql.toUpperCase().includes("STATUS = 'RESOLVED'")) {
      target.status = 'resolved';
      target.is_resolved = true;
    }

    // Merge parameterized updates
    for (const p of params) {
      if (typeof p === 'string' && (p.startsWith('{') || p.startsWith('['))) {
        try { target.terminology_config = JSON.parse(p); } catch { /* ignore */ }
      }
    }

    target.updated_at = new Date().toISOString();
    return { rows: [target], rowCount: 1, command: 'UPDATE' };
  }

  private handleDelete(sql: string, params: any[]): MockQueryResult {
    const match = sql.match(/DELETE\s+FROM\s+(\w+)/i);
    if (!match) return { rows: [], rowCount: 0, command: 'DELETE' };

    const tableName = match[1].toLowerCase();
    const table = this.getTable(tableName);

    for (const [key, r] of table.entries()) {
      const isMatch = params.every((p) => Object.values(r).some((v) => v === p || String(v) === String(p)));
      if (isMatch) {
        table.delete(key);
        return { rows: [{ id: r.id, course_id: r.course_id || r.id, note_id: r.note_id || r.id, user_id: r.user_id || r.id }], rowCount: 1, command: 'DELETE' };
      }
    }

    return { rows: [], rowCount: 0, command: 'DELETE' };
  }

  private getIdKey(tableName: string, record: Record<string, any>): string {
    if (record.course_id || tableName === 'lms_courses') return 'course_id';
    if (record.module_id || tableName === 'lms_course_modules') return 'module_id';
    if (record.lesson_id || tableName === 'lms_course_lessons') return 'lesson_id';
    if (record.student_id && tableName === 'lms_student_profiles') return 'student_id';
    if (record.enrollment_id || tableName === 'lms_enrollments') return 'enrollment_id';
    if (record.session_id || tableName === 'lms_live_sessions') return 'session_id';
    if (record.poll_id || tableName === 'lms_live_polls') return 'poll_id';
    if (record.doubt_id || tableName === 'lms_doubts') return 'doubt_id';
    if (record.answer_id || tableName === 'lms_doubt_answers') return 'answer_id';
    if (record.quiz_id || tableName === 'lms_quizzes') return 'quiz_id';
    if (record.question_id || tableName === 'lms_quiz_questions') return 'question_id';
    if (record.note_id || tableName === 'lms_student_notes') return 'note_id';
    if (record.path_id || tableName === 'lms_learning_paths') return 'path_id';
    return 'id';
  }

  private findConflictRecord(tableName: string, record: Record<string, any>): any | null {
    const table = this.getTable(tableName);
    for (const r of table.values()) {
      if (tableName === 'users' && r.email === record.email) return r;
      if (tableName === 'lms_student_profiles' && r.student_id === record.student_id) return r;
      if (tableName === 'lms_enrollments' && r.student_id === record.student_id && r.course_id === record.course_id) return r;
      if (tableName === 'lms_gamification_profiles' && r.student_id === record.student_id) return r;
      if (tableName === 'lms_live_attendees' && r.session_id === record.session_id && r.student_id === record.student_id) return r;
      if (tableName === 'lms_live_poll_votes' && r.poll_id === record.poll_id && r.student_id === record.student_id) return r;
      if (tableName === 'lms_lesson_progress' && r.student_id === record.student_id && r.lesson_id === record.lesson_id) return r;
      if (tableName === 'organization_members' && r.org_id === record.org_id && r.user_id === record.user_id) return r;
    }
    return null;
  }
}
