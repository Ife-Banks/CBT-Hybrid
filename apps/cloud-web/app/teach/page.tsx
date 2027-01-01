'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  Check,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type User = { id: string; role: string; full_name: string; school?: { name: string } };
type Branding = {
  school_name: string | null;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
};
type Section = 'overview' | 'questions' | 'exams' | 'sittings' | 'results' | 'imports';
type Row = Record<string, unknown>;
type Dashboard = {
  results: { awaitingReview: number; awaitingRelease: number };
  sittings: { upcoming: number };
  activeImports: number;
  exams: Array<{ id: string; title: string; subject: string | null; classes: number }>;
};
type Item = { id: string; name: string };
type CourseAssignment = {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
};
type Question = {
  id: string;
  stem: string;
  type: string;
  subjectId: string;
  marks: number;
  status: string;
  options?: Array<{ id: string; label: string; body: string; isCorrect?: boolean }>;
  fillAnswers?: { answers?: string[]; case_sensitive?: boolean };
  matchingPairs?: Array<{ left: string; right: string }>;
  correctOrder?: string[];
  explanation?: string;
};
type Exam = {
  id: string;
  title: string;
  subjectId: string;
  classIds?: string[];
  durationMin: number;
  status?: string;
  instructions?: string;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  negativeMarking?: boolean;
  showScoreToStudent?: boolean;
  passMarkPct?: number;
};
const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:3000/api/v1' : '/api/v1')
).replace(/\/$/, '');
const sections: Array<{ id: Section; title: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', title: 'Overview', icon: LayoutDashboard },
  { id: 'questions', title: 'Question bank', icon: ClipboardList },
  { id: 'exams', title: 'Exams & builder', icon: BookOpenCheck },
  { id: 'sittings', title: 'Sittings', icon: CalendarDays },
  { id: 'results', title: 'Results', icon: Check },
  { id: 'imports', title: 'Question imports', icon: Plus },
];
function cookie(name: string) {
  return typeof document === 'undefined'
    ? ''
    : document.cookie
        .split('; ')
        .find((part) => part.startsWith(`${name}=`))
        ?.slice(name.length + 1) || '';
}
async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD'].includes(method)) {
    const token = decodeURIComponent(cookie('cbt_csrf'));
    if (token) headers.set('X-CSRF-Token', token);
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        'We couldn’t reach the platform service. Check your connection and try again.',
      );
    }
    throw error;
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = data as { detail?: string; message?: string; title?: string } | null;
    throw new Error(
      error?.detail || error?.message || error?.title || `Request failed (${response.status})`,
    );
  }
  return data as T;
}
function list<T>(value: unknown, key?: string): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const data = record.data ?? (key ? record[key] : undefined) ?? record.items;
    return Array.isArray(data) ? (data as T[]) : [];
  }
  return [];
}
function shortId(id?: string) {
  return id ? id.slice(0, 8) : '—';
}

export default function TeacherPortal() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [branding, setBranding] = useState<Branding>({
    school_name: null,
    logo_url: null,
    primary_color: '#2563eb',
    secondary_color: '#0f172a',
  });
  const [section, setSection] = useState<Section>('overview');
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [subjects, setSubjects] = useState<Item[]>([]);
  const [classes, setClasses] = useState<Item[]>([]);
  const [assignments, setAssignments] = useState<CourseAssignment[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [credentials, setCredentials] = useState({ identifier: '', password: '' });
  const [modal, setModal] = useState('');
  const [form, setForm] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [paper, setPaper] = useState<
    Array<{ questionId: string; position: number; marksOverride?: number }>
  >([]);
  const [file, setFile] = useState<File | null>(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [detail, setDetail] = useState<Row | null>(null);
  const [examStats, setExamStats] = useState<Row | null>(null);
  const [importRows, setImportRows] = useState<Row[]>([]);
  const [activeImportId, setActiveImportId] = useState('');
  const [remarkPreview, setRemarkPreview] = useState<Row | null>(null);
  const refresh = useCallback(
    async (target: Section) => {
      if (target === 'overview') {
        setDashboard(await api('/dashboard/teacher'));
        return;
      }
      if (target === 'questions') {
        const all = list<Question>(await api('/questions?page=1&limit=100'), 'questions');
        setQuestions(
          all.filter((question) => subjects.some((subject) => subject.id === question.subjectId)),
        );
      }
      if (target === 'exams') {
        const all = list<Exam>(await api('/exams'), 'exams');
        setExams(
          all.filter((exam) => {
            const courseAssignments = assignments.filter(
              (item) => item.subjectId === exam.subjectId,
            );
            return (
              !exam.classIds?.length ||
              courseAssignments.some((item) => exam.classIds?.includes(item.classId))
            );
          }),
        );
      }
      if (target === 'sittings') {
        const all = list<Exam>(await api('/exams'), 'exams');
        const teacherExams = all.filter((exam) => {
          const courseAssignments = assignments.filter((item) => item.subjectId === exam.subjectId);
          return (
            !exam.classIds?.length ||
            courseAssignments.some((item) => exam.classIds?.includes(item.classId))
          );
        });
        const groups = await Promise.all(
          teacherExams.map((exam) => api<unknown>(`/exams/${exam.id}/sittings`).catch(() => [])),
        );
        setRows(groups.flatMap((group) => list<Row>(group, 'sittings')));
      }
      if (target === 'results') {
        const [results, examRows] = await Promise.all([
          api<unknown>('/results?limit=100'),
          api<unknown>('/exams'),
        ]);
        setRows(list<Row>(results));
        setExams(
          list<Exam>(examRows, 'exams').filter((exam) => {
            const courseAssignments = assignments.filter(
              (item) => item.subjectId === exam.subjectId,
            );
            return (
              !exam.classIds?.length ||
              courseAssignments.some((item) => exam.classIds?.includes(item.classId))
            );
          }),
        );
      }
      if (target === 'imports') setRows(list<Row>(await api('/imports?kind=questions'), 'jobs'));
    },
    [assignments, subjects],
  );
  async function loadReferences() {
    const [subjectRows, classRows, assignmentRows] = await Promise.all([
      api<unknown>('/questions/subjects'),
      api<unknown>('/exams/classes'),
      api<unknown>('/class-subjects'),
    ]);
    const assigned = list<CourseAssignment>(assignmentRows);
    setAssignments(assigned);
    const subjectIds = new Set(assigned.map((item) => item.subjectId));
    const classIds = new Set(assigned.map((item) => item.classId));
    setSubjects(list<Item>(subjectRows).filter((item) => subjectIds.has(item.id)));
    setClasses(list<Item>(classRows).filter((item) => classIds.has(item.id)));
  }
  useEffect(() => {
    let active = true;
    api<{ user: User }>('/auth/me')
      .then(async ({ user: current }) => {
        if (current.role !== 'teacher') throw new Error('This portal is for Teacher accounts.');
        if (!active) return;
        setUser(current);
        const [data, subjectRows, classRows, assignmentRows, brand] = await Promise.all([
          api<Dashboard>('/dashboard/teacher'),
          api<unknown>('/questions/subjects'),
          api<unknown>('/exams/classes'),
          api<unknown>('/class-subjects'),
          api<{ branding: Branding }>('/settings/branding'),
        ]);
        if (active) {
          const assigned = list<CourseAssignment>(assignmentRows);
          const subjectIds = new Set(assigned.map((item) => item.subjectId));
          const classIds = new Set(assigned.map((item) => item.classId));
          setDashboard(data);
          setAssignments(assigned);
          setSubjects(list<Item>(subjectRows).filter((item) => subjectIds.has(item.id)));
          setClasses(list<Item>(classRows).filter((item) => classIds.has(item.id)));
          setBranding(brand.branding);
        }
      })
      .catch((caught: Error) => {
        if (active && !caught.message.includes('(401)')) setAuthError(caught.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function openSection(target: Section) {
    setSection(target);
    setSearch('');
    setSelected([]);
    setNotice('');
    setError('');
    setMobileNav(false);
    setBusy(true);
    try {
      await refresh(target);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setAuthError('');
    try {
      const response = await api<{ user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });
      if (response.user.role !== 'teacher') throw new Error('This portal is for Teacher accounts.');
      setUser(response.user);
      const brand = await api<{ branding: Branding }>('/settings/branding');
      setBranding(brand.branding);
      setDashboard(await api('/dashboard/teacher'));
      await loadReferences();
    } catch (caught) {
      setAuthError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }
  async function signOut() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* Session may already be expired. */
    }
    setUser(null);
    setDashboard(null);
  }
  async function createRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (modal === 'question' || modal === 'questionEdit') {
        const type = form.type || 'single_choice';
        const body: Row = {
          subjectId: form.subjectId,
          type,
          stem: form.stem,
          marks: Number(form.marks || 1),
          difficulty: form.difficulty || 'medium',
          explanation: form.explanation || undefined,
        };
        if (type === 'single_choice' || type === 'multi_choice') {
          const correct = (form.correct || '').split(',').map((part) => part.trim().toUpperCase());
          const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
          body.options = labels
            .map((label, index) => ({
              label,
              body: form[`option${index}`]?.trim(),
              isCorrect: correct.includes(label),
              sortOrder: index,
            }))
            .filter((option) => option.body);
        }
        if (type === 'true_false') {
          body.correct = form.correct === 'true';
          if (modal === 'questionEdit')
            body.options = [
              { label: 'A', body: 'True', isCorrect: form.correct === 'true', sortOrder: 0 },
              { label: 'B', body: 'False', isCorrect: form.correct === 'false', sortOrder: 1 },
            ];
        }
        if (type === 'fill_blank')
          body.fillAnswers = {
            answers: [form.answer],
            case_sensitive: form.caseSensitive === 'true',
          };
        if (type === 'matching')
          body.matchingPairs = (form.pairs || '')
            .split('\n')
            .map((line) => line.split('|'))
            .filter((pair) => pair.length === 2)
            .map((pair) => ({ left: pair[0]?.trim() || '', right: pair[1]?.trim() || '' }));
        if (type === 'ordering')
          body.correctOrder = (form.order || '')
            .split('\n')
            .map((part) => part.trim())
            .filter(Boolean);
        await api(modal === 'questionEdit' ? `/questions/${form.id}` : '/questions', {
          method: modal === 'questionEdit' ? 'PUT' : 'POST',
          body: JSON.stringify(body),
        });
        await refresh('questions');
        setNotice(modal === 'questionEdit' ? 'Question updated.' : 'Question saved to your bank.');
      }
      if (modal === 'exam') {
        await api('/exams', {
          method: 'POST',
          body: JSON.stringify({
            title: form.title,
            subjectId: form.subjectId,
            durationMin: Number(form.durationMin || 60),
            kind: form.kind || 'exam',
            instructions: form.instructions || undefined,
            shuffleQuestions: form.shuffleQuestions === 'true',
            shuffleOptions: form.shuffleOptions === 'true',
            negativeMarking: form.negativeMarking === 'true',
            showScoreToStudent: form.showScoreToStudent === 'true',
            passMarkPct: form.passMarkPct ? Number(form.passMarkPct) : undefined,
          }),
        });
        await refresh('exams');
        setNotice('Exam created as a draft.');
      }
      if (modal === 'sitting') {
        await api('/exams/sittings', {
          method: 'POST',
          body: JSON.stringify({
            examId: form.examId,
            classId: form.classId,
            windowStart: new Date(form.windowStart || '').toISOString(),
            windowEnd: new Date(form.windowEnd || '').toISOString(),
            extraTimeMin: Number(form.extraTimeMin || 0),
          }),
        });
        await refresh('sittings');
        setNotice('Sitting scheduled.');
      }
      if (modal === 'import') {
        if (!file) return;
        if (file.size > 10 * 1024 * 1024)
          throw new Error('Question files must be 10 MB or smaller.');
        const body = new FormData();
        body.set('kind', 'questions');
        body.set('file', file);
        await api('/imports', { method: 'POST', body });
        await refresh('imports');
        setNotice('Question file uploaded for validation.');
      }
      setModal('');
      setForm({});
      setFile(null);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function buildPaper(exam: Exam) {
    setSelectedExam(exam);
    setModal('builder');
    setBusy(true);
    try {
      setPaper(await api(`/exams/${exam.id}/questions`));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function savePaper(
    next: Array<{ questionId: string; position: number; marksOverride?: number }>,
  ) {
    if (!selectedExam) return;
    setBusy(true);
    try {
      await api(`/exams/${selectedExam.id}/questions/reorder`, {
        method: 'PUT',
        body: JSON.stringify({
          questionPositions: next.map((item, index) => ({
            questionId: item.questionId,
            position: index + 1,
          })),
        }),
      });
      setPaper(next.map((item, index) => ({ ...item, position: index + 1 })));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function addQuestion(id: string) {
    if (!selectedExam || paper.some((item) => item.questionId === id)) return;
    setBusy(true);
    try {
      await api(`/exams/${selectedExam.id}/questions/bulk`, {
        method: 'POST',
        body: JSON.stringify({ method: 'individual', questionIds: [id] }),
      });
      setPaper([...paper, { questionId: id, position: paper.length + 1 }]);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function removeQuestion(id: string) {
    if (!selectedExam) return;
    setBusy(true);
    try {
      await api(`/exams/${selectedExam.id}/questions/${id}`, { method: 'DELETE' });
      setPaper(
        paper
          .filter((item) => item.questionId !== id)
          .map((item, index) => ({ ...item, position: index + 1 })),
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function duplicateExam(exam: Exam) {
    setBusy(true);
    try {
      await api(`/exams/${exam.id}/duplicate`, { method: 'POST' });
      await refresh('exams');
      setNotice(`“${exam.title}” duplicated as a draft.`);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function editQuestion(question: Question) {
    setForm({
      id: question.id,
      subjectId: question.subjectId,
      type: question.type,
      stem: question.stem,
      marks: String(question.marks),
      difficulty: 'medium',
      explanation: question.explanation || '',
      answer: question.fillAnswers?.answers?.[0] || '',
      caseSensitive: question.fillAnswers?.case_sensitive ? 'true' : 'false',
      pairs: question.matchingPairs?.map((pair) => `${pair.left} | ${pair.right}`).join('\n') || '',
      order: question.correctOrder?.join('\n') || '',
      ...Object.fromEntries(
        (question.options || []).map((option, index) => [`option${index}`, option.body]),
      ),
      correct:
        question.type === 'true_false'
          ? String((question.options || []).find((option) => option.isCorrect)?.body === 'True')
          : (question.options || [])
              .filter((option) => option.isCorrect)
              .map((option) => option.label)
              .join(','),
    });
    setModal('questionEdit');
  }
  async function questionAction(id: string, action: 'approve' | 'retire' | 'version') {
    setBusy(true);
    try {
      await api(`/questions/${id}/${action}`, { method: 'POST' });
      await refresh('questions');
      setNotice(action === 'version' ? 'A new draft version was created.' : `Question ${action}d.`);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function openImport(id: string) {
    setBusy(true);
    setActiveImportId(id);
    try {
      const response = await api<unknown>(`/imports/${id}/rows?limit=100`);
      setImportRows(list<Row>(response, 'rows'));
      setModal('importReview');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function saveImportRow(row: Row) {
    const id = String(row.id);
    try {
      const parsed = JSON.parse(String(row.editor || JSON.stringify(row.parsed || {}))) as Row;
      await api(`/imports/${activeImportId}/rows/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ parsed }),
      });
      setNotice('Import row updated and revalidated.');
      await openImport(activeImportId);
    } catch (caught) {
      setError((caught as Error).message);
    }
  }
  async function skipImportRow(id: string) {
    setBusy(true);
    try {
      await api(`/imports/${activeImportId}/rows/${id}/skip`, { method: 'POST' });
      await openImport(activeImportId);
      await refresh('imports');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function previewRemark(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const question = questions.find((item) => item.id === form.questionId);
      const body: Row = { question_id: form.questionId, reason: form.reason };
      if (
        question?.type === 'single_choice' ||
        question?.type === 'multi_choice' ||
        question?.type === 'true_false'
      )
        body.correct_option_ids = (form.correctOptionIds || '').split(',').filter(Boolean);
      if (question?.type === 'fill_blank') {
        body.fill_answers = [form.answer];
        body.case_sensitive = form.caseSensitive === 'true';
      }
      const result = await api<Row>(`/exams/${form.examId}/key-corrections`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setRemarkPreview(result);
      setNotice('Re-mark preview created. Review the changes before applying.');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function applyRemark() {
    if (!form.examId || !remarkPreview) return;
    const run = (remarkPreview.run || remarkPreview) as Row;
    const runId = String(run.id || run.runId || '');
    if (!runId || !window.confirm('Apply this answer-key correction and re-mark affected results?'))
      return;
    setBusy(true);
    try {
      await api(`/exams/${form.examId}/key-corrections/${runId}/apply`, {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      });
      setModal('');
      setRemarkPreview(null);
      await refresh('results');
      setNotice('Answer key correction applied and results re-marked.');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function startRemark(exam: Exam) {
    setBusy(true);
    try {
      if (!questions.length)
        setQuestions(list<Question>(await api('/questions?page=1&limit=100'), 'questions'));
      setForm({ examId: exam.id });
      setRemarkPreview(null);
      setModal('remark');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function sittingAction(id: string, action: 'open' | 'close' | 'cancel') {
    if (action === 'cancel' && !window.confirm('Cancel this sitting?')) return;
    setBusy(true);
    try {
      await api(`/exams/sittings/${id}/${action}`, { method: 'POST' });
      await refresh('sittings');
      setNotice(`Sitting ${action}ed.`);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function loadStats(exam: Exam) {
    setSelectedExam(exam);
    setBusy(true);
    try {
      setExamStats(await api(`/exams/${exam.id}/stats`));
      setModal('stats');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function showResult(id: string) {
    setBusy(true);
    setError('');
    try {
      const result = await api<Row>(`/results/${id}`);
      const answers = list<Row>(result.answers).map((answer) => ({ ...answer }));
      const enriched = await Promise.all(
        answers.map(async (answer) => {
          try {
            const question = await api<Question>(`/questions/${String(answer.questionId)}`);
            return { ...answer, question };
          } catch {
            return answer;
          }
        }),
      );
      setDetail({ ...result, answers: enriched });
      setModal('result');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function markEssay(answer: Row) {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      const marks = Number(answer.markInput ?? answer.marks ?? 0);
      const maxMarks = Number(answer.maxMarks ?? 0);
      if (!Number.isFinite(marks) || marks < 0 || marks > maxMarks)
        throw new Error(`Enter a score from 0 to ${maxMarks}.`);
      const updated = await api<Row>(
        `/results/${String(detail.id)}/answers/${String(answer.questionId)}/marks`,
        {
          method: 'POST',
          body: JSON.stringify({ marks, comment: String(answer.commentInput ?? '') }),
        },
      );
      const oldAnswers = list<Row>(detail.answers);
      setDetail({
        ...updated,
        answers: oldAnswers.map((item) =>
          item.questionId === answer.questionId
            ? { ...item, marks, comment: answer.commentInput ?? '' }
            : item,
        ),
      });
      await refresh('results');
      setNotice('Essay score saved and result total recalculated.');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function publish(exam: Exam) {
    if (!window.confirm(`Publish “${exam.title}” and build its offline pack?`)) return;
    setBusy(true);
    try {
      await api(`/exams/${exam.id}/publish`, { method: 'POST' });
      await refresh('exams');
      setNotice('Exam pack published.');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function resultAction(action: 'review' | 'release', ids: string[]) {
    if (
      action === 'release' &&
      !window.confirm(
        'Release eligible results to families? School policy may block teacher release.',
      )
    )
      return;
    setBusy(true);
    try {
      await api(`/results/${action}`, {
        method: 'POST',
        headers: action === 'release' ? { 'Idempotency-Key': crypto.randomUUID() } : undefined,
        body: JSON.stringify({
          result_ids: ids,
          ...(action === 'release' ? { notify: true } : {}),
        }),
      });
      setSelected([]);
      await refresh('results');
      setNotice(action === 'review' ? 'Results marked reviewed.' : 'Eligible results released.');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const filteredQuestions = useMemo(
    () =>
      questions.filter((item) =>
        `${item.stem} ${item.type} ${item.status}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [questions, search],
  );
  const filteredExams = useMemo(
    () =>
      exams.filter((item) =>
        `${item.title} ${item.status}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [exams, search],
  );
  const filteredRows = useMemo(
    () => rows.filter((item) => JSON.stringify(item).toLowerCase().includes(search.toLowerCase())),
    [rows, search],
  );
  const title = sections.find((item) => item.id === section)?.title || 'Teacher Portal';
  const schoolName = branding.school_name || user?.school?.name || 'Your school';
  if (loading && !user)
    return (
      <main
        role="status"
        aria-live="polite"
        className="grid min-h-screen place-items-center text-sm text-muted-foreground"
      >
        Loading your teacher workspace…
      </main>
    );
  if (!user)
    return (
      <main
        className="login-layout"
        style={
          {
            '--primary': branding.primary_color,
            '--color-primary': branding.primary_color,
            '--teacher-secondary': branding.secondary_color,
          } as CSSProperties
        }
      >
        <section className="login-story">
          <div className="brand-lockup">
            {branding.logo_url ? (
              <img
                className="school-logo"
                src={branding.logo_url}
                alt={`${branding.school_name || 'School'} logo`}
              />
            ) : (
              <span className="brand-mark">
                <GraduationCap size={23} />
              </span>
            )}
            <span>{branding.school_name || 'Schooldesk'}</span>
          </div>
          <div>
            <Badge>TEACHER WORKSPACE</Badge>
            <h1>Plan, teach, and see learning clearly.</h1>
            <p>Build question banks, prepare exams, and review student progress.</p>
          </div>
        </section>
        <section className="login-panel">
          <Card className="login-card">
            <CardHeader>
              <CardTitle className="text-2xl">Welcome back</CardTitle>
              <CardDescription>
                Sign in to {branding.school_name || 'your school'} with your Teacher account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={signIn}>
                <label className="field-label">
                  Email or phone
                  <input
                    autoComplete="username"
                    value={credentials.identifier}
                    onChange={(event) =>
                      setCredentials({ ...credentials, identifier: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="field-label">
                  Password
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={credentials.password}
                    onChange={(event) =>
                      setCredentials({ ...credentials, password: event.target.value })
                    }
                    required
                  />
                </label>
                {authError && (
                  <p className="error-box" role="alert">
                    {authError}
                  </p>
                )}
                <Button className="w-full" disabled={loading}>
                  Sign in <ArrowRight size={16} />
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>
      </main>
    );

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <div
        className="admin-shell"
        style={
          {
            '--primary': branding.primary_color,
            '--color-primary': branding.primary_color,
            '--teacher-secondary': branding.secondary_color,
          } as CSSProperties
        }
      >
        <aside className={cn('sidebar', mobileNav && 'sidebar-open')}>
          <div className="sidebar-brand">
            {branding.logo_url ? (
              <img className="school-logo" src={branding.logo_url} alt={`${schoolName} logo`} />
            ) : (
              <span className="brand-mark">
                <GraduationCap size={21} />
              </span>
            )}
            <span>{schoolName}</span>
            <Button
              variant="ghost"
              size="icon"
              className="mobile-close"
              onClick={() => setMobileNav(false)}
              aria-label="Close navigation"
            >
              <X size={18} />
            </Button>
          </div>
          <div className="school-switch">
            <Avatar className="school-avatar">
              {branding.logo_url && <AvatarImage src={branding.logo_url} alt="" />}
              <AvatarFallback>{schoolName.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div>
              <p>{schoolName}</p>
              <span>Teacher workspace</span>
            </div>
          </div>
          <nav id="portal-navigation" className="nav-groups" aria-label="Teacher portal">
            {sections.map((item) => (
              <button
                key={item.id}
                aria-current={section === item.id ? 'page' : undefined}
                className={cn('nav-item', section === item.id && 'nav-item-active')}
                onClick={() => void openSection(item.id)}
              >
                <item.icon size={17} />
                <span>{item.title}</span>
                {item.id === 'results' && dashboard?.results.awaitingReview ? (
                  <Badge className="ml-auto">{dashboard.results.awaitingReview}</Badge>
                ) : null}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <button className="profile-row" onClick={() => void signOut()}>
              <Avatar>
                <AvatarFallback>
                  {user.full_name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join('')
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="profile-copy">
                <strong>{user.full_name}</strong>
                <small>Teacher · Sign out</small>
              </span>
              <LogOut size={16} />
            </button>
          </div>
        </aside>
        {mobileNav && (
          <button
            aria-label="Close navigation"
            className="nav-scrim"
            onClick={() => setMobileNav(false)}
          />
        )}
        <div className="main-column">
          <header className="topbar">
            <div className="topbar-left">
              <Button
                variant="ghost"
                size="icon"
                className="mobile-menu"
                aria-label="Open navigation"
                aria-expanded={mobileNav}
                aria-controls="portal-navigation"
                onClick={() => setMobileNav(true)}
              >
                <Menu size={20} />
              </Button>
              <span className="breadcrumb">
                Teacher workspace <span>/</span> <strong>{title}</strong>
              </span>
            </div>
            <Button size="sm" variant="outline" onClick={() => void openSection(section)}>
              Refresh
            </Button>
          </header>
          <main id="main-content" tabIndex={-1} className="content-area">
            <div className="page-title-row">
              <div>
                <p className="page-kicker">TEACHER WORKSPACE</p>
                <h1>{title}</h1>
                <p className="page-subtitle">
                  Prepare assessments and review learning across your school.
                </p>
              </div>
              {['questions', 'exams', 'sittings'].includes(section) && (
                <Button
                  onClick={() => {
                    setForm({});
                    setError('');
                    setModal(
                      section === 'questions'
                        ? 'question'
                        : section === 'exams'
                          ? 'exam'
                          : 'sitting',
                    );
                  }}
                >
                  <Plus size={15} />{' '}
                  {section === 'questions'
                    ? 'New question'
                    : section === 'exams'
                      ? 'New exam'
                      : 'Schedule sitting'}
                </Button>
              )}
              {section === 'imports' && (
                <Button
                  onClick={() => {
                    setForm({});
                    setError('');
                    setModal('import');
                  }}
                >
                  <Plus size={15} /> Import questions
                </Button>
              )}
            </div>
            {error && (
              <div className="error-box page-error" role="alert">
                {error}
              </div>
            )}
            {notice && (
              <div className="success-box">
                <Check size={16} />
                {notice}
                <button onClick={() => setNotice('')} aria-label="Dismiss message">
                  <X size={15} />
                </button>
              </div>
            )}
            {section === 'overview' && (
              <div className="dashboard-content">
                <div className="stats-grid">
                  <Stat
                    title="My exams"
                    value={dashboard?.exams.length || 0}
                    icon={BookOpenCheck}
                    onClick={() => void openSection('exams')}
                  />
                  <Stat
                    title="Upcoming sittings"
                    value={dashboard?.sittings.upcoming || 0}
                    icon={CalendarDays}
                    onClick={() => void openSection('sittings')}
                  />
                  <Stat
                    title="Results to review"
                    value={dashboard?.results.awaitingReview || 0}
                    icon={ClipboardList}
                    onClick={() => void openSection('results')}
                  />
                  <Stat
                    title="Imports processing"
                    value={dashboard?.activeImports || 0}
                    icon={Plus}
                    onClick={() => void openSection('imports')}
                  />
                </div>
                <div className="dashboard-lower">
                  <Card className="recent-card">
                    <CardHeader>
                      <CardTitle>My recent exams</CardTitle>
                      <CardDescription>Teacher-created assessments in this school.</CardDescription>
                    </CardHeader>
                    <CardContent className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Exam</th>
                            <th>Subject</th>
                            <th>Classes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashboard?.exams.map((exam) => (
                            <tr key={exam.id}>
                              <td>{exam.title}</td>
                              <td>{exam.subject || '—'}</td>
                              <td>{exam.classes}</td>
                            </tr>
                          ))}
                          {!dashboard?.exams.length && (
                            <tr>
                              <td colSpan={3} className="empty-row">
                                No exams yet. Create one to get started.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle>Quick actions</CardTitle>
                      <CardDescription>Common teaching tasks.</CardDescription>
                    </CardHeader>
                    <CardContent className="quick-actions">
                      <button onClick={() => void openSection('questions')}>
                        <ClipboardList size={17} /> Browse question bank <ArrowRight size={15} />
                      </button>
                      <button
                        onClick={() => {
                          setForm({});
                          setModal('exam');
                        }}
                      >
                        <BookOpenCheck size={17} /> Create an exam <ArrowRight size={15} />
                      </button>
                      <button onClick={() => void openSection('results')}>
                        <Check size={17} /> Review results <ArrowRight size={15} />
                      </button>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}
            {section === 'questions' && (
              <Card className="data-card">
                <CardHeader className="data-toolbar">
                  <div>
                    <CardTitle>Question bank</CardTitle>
                    <CardDescription>
                      Review, edit, approve, retire, or version your assessment questions.
                    </CardDescription>
                  </div>
                  <SearchInput search={search} setSearch={setSearch} />
                </CardHeader>
                <CardContent className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Question</th>
                        <th>Type</th>
                        <th>Marks</th>
                        <th>Status</th>
                        <th>Usage</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {busy ? (
                        <tr>
                          <td colSpan={6} className="empty-row">
                            Loading questions…
                          </td>
                        </tr>
                      ) : (
                        filteredQuestions.map((question) => (
                          <tr key={question.id}>
                            <td>{question.stem.slice(0, 130)}</td>
                            <td>{question.type.replaceAll('_', ' ')}</td>
                            <td>{question.marks}</td>
                            <td>
                              <Badge
                                variant={question.status === 'approved' ? 'success' : 'secondary'}
                              >
                                {question.status}
                              </Badge>
                            </td>
                            <td>
                              {String(
                                (question as Question & { usageCount?: number }).usageCount ?? 0,
                              )}
                            </td>
                            <td className="row-actions">
                              {question.status === 'draft' && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void editQuestion(question)}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => void questionAction(question.id, 'approve')}
                                  >
                                    Approve
                                  </Button>
                                </>
                              )}
                              {question.status === 'approved' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void questionAction(question.id, 'version')}
                                >
                                  New version
                                </Button>
                              )}
                              {question.status !== 'retired' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void questionAction(question.id, 'retire')}
                                >
                                  Retire
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                      {!filteredQuestions.length && (
                        <tr>
                          <td colSpan={6} className="empty-row">
                            No questions found for this school.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
            {section === 'exams' && (
              <Card className="data-card">
                <CardHeader className="data-toolbar">
                  <div>
                    <CardTitle>Exam papers</CardTitle>
                    <CardDescription>
                      Set exam rules, build and preview the paper, schedule a sitting, and publish
                      its offline pack.
                    </CardDescription>
                  </div>
                  <SearchInput search={search} setSearch={setSearch} />
                </CardHeader>
                <CardContent className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Exam</th>
                        <th>Duration</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {busy ? (
                        <tr>
                          <td colSpan={4} className="empty-row">
                            Loading exams…
                          </td>
                        </tr>
                      ) : filteredExams.length ? (
                        filteredExams.map((exam) => (
                          <tr key={exam.id}>
                            <td>{exam.title}</td>
                            <td>{exam.durationMin} min</td>
                            <td>
                              <Badge
                                variant={exam.status === 'published' ? 'success' : 'secondary'}
                              >
                                {exam.status || 'draft'}
                              </Badge>
                            </td>
                            <td className="row-actions">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void buildPaper(exam)}
                              >
                                Build / preview
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void duplicateExam(exam)}
                              >
                                Duplicate
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void loadStats(exam)}
                              >
                                Statistics
                              </Button>
                              {exam.status === 'published' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void startRemark(exam)}
                                >
                                  Re-mark
                                </Button>
                              )}
                              {exam.status !== 'published' && (
                                <Button size="sm" onClick={() => void publish(exam)}>
                                  Publish pack
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="empty-row">
                            No exams yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
            {section === 'sittings' && (
              <Card className="data-card">
                <CardHeader className="data-toolbar">
                  <div>
                    <CardTitle>Exam sittings</CardTitle>
                    <CardDescription>
                      Schedule, open, close, and cancel sittings for your classes.
                    </CardDescription>
                  </div>
                  <SearchInput search={search} setSearch={setSearch} />
                </CardHeader>
                <CardContent className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Exam</th>
                        <th>Class</th>
                        <th>Opens</th>
                        <th>Closes</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {busy ? (
                        <tr>
                          <td colSpan={6} className="empty-row">
                            Loading sittings…
                          </td>
                        </tr>
                      ) : (
                        filteredRows.map((row, index) => {
                          const id = String(row.id || index);
                          const status = String(row.status || 'scheduled');
                          return (
                            <tr key={id}>
                              <td>{shortId(String(row.examId || ''))}</td>
                              <td>{shortId(String(row.classId || ''))}</td>
                              <td>{String(row.windowStart || '—')}</td>
                              <td>{String(row.windowEnd || '—')}</td>
                              <td>
                                <Badge variant="secondary">{status}</Badge>
                              </td>
                              <td className="row-actions">
                                {status === 'scheduled' && (
                                  <Button size="sm" onClick={() => void sittingAction(id, 'open')}>
                                    Open
                                  </Button>
                                )}
                                {status === 'open' && (
                                  <Button size="sm" onClick={() => void sittingAction(id, 'close')}>
                                    Close
                                  </Button>
                                )}
                                {['scheduled', 'open'].includes(status) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void sittingAction(id, 'cancel')}
                                  >
                                    Cancel
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                      {!filteredRows.length && (
                        <tr>
                          <td colSpan={6} className="empty-row">
                            No sittings scheduled.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
            {section === 'results' && (
              <Card className="data-card">
                <CardHeader className="data-toolbar">
                  <div>
                    <CardTitle>Results</CardTitle>
                    <CardDescription>
                      Inspect answer details, mark review, and release eligible results to families.
                    </CardDescription>
                  </div>
                  <SearchInput search={search} setSearch={setSearch} />
                </CardHeader>
                {selected.length > 0 && (
                  <div className="bulk-actions">
                    <span>{selected.length} selected</span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void resultAction('review', selected)}
                    >
                      Mark reviewed
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => void resultAction('release', selected)}
                    >
                      Release eligible
                    </Button>
                  </div>
                )}
                <CardContent className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Select</th>
                        <th>Student</th>
                        <th>Exam</th>
                        <th>Score</th>
                        <th>Percent</th>
                        <th>Status</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.map((row) => {
                        const id = String(row.id);
                        return (
                          <tr key={id}>
                            <td>
                              <input
                                aria-label={`Select result ${id}`}
                                type="checkbox"
                                checked={selected.includes(id)}
                                onChange={(event) =>
                                  setSelected(
                                    event.target.checked
                                      ? [...selected, id]
                                      : selected.filter((value) => value !== id),
                                  )
                                }
                              />
                            </td>
                            <td>{shortId(String(row.studentId || ''))}</td>
                            <td>{shortId(String(row.examId || ''))}</td>
                            <td>
                              {String(row.score ?? '—')} / {String(row.maxScore ?? '—')}
                            </td>
                            <td>{String(row.percent ?? '—')}%</td>
                            <td>
                              <Badge variant="secondary">{String(row.status || 'draft')}</Badge>
                            </td>
                            <td>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void showResult(id)}
                              >
                                Details
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                      {!filteredRows.length && (
                        <tr>
                          <td colSpan={7} className="empty-row">
                            No results to review.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
            {section === 'imports' && (
              <Card className="data-card">
                <CardHeader className="data-toolbar">
                  <div>
                    <CardTitle>Question imports</CardTitle>
                    <CardDescription>
                      CSV, XLSX, or DOCX. Preview rows, fix or skip them, then confirm valid rows.
                    </CardDescription>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => void openSection('imports')}>
                    Refresh
                  </Button>
                </CardHeader>
                <CardContent className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>File</th>
                        <th>Status</th>
                        <th>Rows</th>
                        <th>Failed</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.map((row, index) => {
                        const id = String(row.id || index);
                        const status = String(row.status || '');
                        return (
                          <tr key={id}>
                            <td>{String(row.source_file || row.filename || '—')}</td>
                            <td>
                              <Badge variant={status === 'completed' ? 'success' : 'secondary'}>
                                {status}
                              </Badge>
                            </td>
                            <td>{String(row.total_rows ?? '—')}</td>
                            <td>{String(row.failed_rows ?? '—')}</td>
                            <td className="row-actions">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void openImport(id)}
                              >
                                Review rows
                              </Button>
                              {['parsed', 'completed'].includes(status) && (
                                <Button
                                  size="sm"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await api(`/imports/${id}/confirm`, { method: 'POST' });
                                      await openSection('imports');
                                      setNotice('Valid question rows imported.');
                                    } catch (caught) {
                                      setError((caught as Error).message);
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                >
                                  Confirm valid rows
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {!filteredRows.length && (
                        <tr>
                          <td colSpan={5} className="empty-row">
                            No question imports yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
          </main>
        </div>
      </div>
      {modal && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal('');
          }}
        >
          <Card className="create-dialog" role="dialog" aria-modal="true">
            <CardHeader>
              <CardTitle>
                {modal === 'question'
                  ? 'Create question'
                  : modal === 'questionEdit'
                    ? 'Edit question'
                    : modal === 'exam'
                      ? 'Create exam'
                      : modal === 'sitting'
                        ? 'Schedule sitting'
                        : modal === 'builder'
                          ? `Build: ${selectedExam?.title || ''}`
                          : modal === 'stats'
                            ? 'Question statistics'
                            : modal === 'result'
                              ? 'Result details'
                              : modal === 'preview'
                                ? `Student preview · ${selectedExam?.title || ''}`
                                : modal === 'importReview'
                                  ? 'Review imported question rows'
                                  : modal === 'remark'
                                    ? 'Preview answer-key correction'
                                    : 'Import questions'}
              </CardTitle>
              <CardDescription>
                {['question', 'questionEdit'].includes(modal) &&
                  'Choice options and answer keys are saved with the question.'}
                {modal === 'preview' &&
                  'Correct answers are hidden in this student-facing preview.'}
                {modal === 'importReview' &&
                  'Edit parsed question JSON or skip invalid rows before confirming the import.'}
                {modal === 'remark' &&
                  'The preview shows affected marks before you apply the correction.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {['question', 'questionEdit'].includes(modal) && (
                <form className="create-form" onSubmit={createRecord}>
                  <label className="field-label">
                    Subject
                    <select
                      required
                      value={form.subjectId || ''}
                      onChange={(event) => setForm({ ...form, subjectId: event.target.value })}
                    >
                      <option value="">Choose subject</option>
                      {subjects.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    Question type
                    <select
                      value={form.type || 'single_choice'}
                      onChange={(event) =>
                        setForm({ ...form, type: event.target.value, correct: '' })
                      }
                    >
                      <option value="single_choice">Single choice</option>
                      <option value="multi_choice">Multiple choice</option>
                      <option value="true_false">True / false</option>
                      <option value="fill_blank">Fill in the blank</option>
                      <option value="essay">Essay</option>
                      <option value="matching">Matching</option>
                      <option value="ordering">Ordering</option>
                    </select>
                  </label>
                  <label className="field-label">
                    Prompt
                    <textarea
                      rows={4}
                      required
                      value={form.stem || ''}
                      onChange={(event) => setForm({ ...form, stem: event.target.value })}
                    />
                  </label>
                  <div className="color-grid">
                    <label className="field-label">
                      Marks
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={form.marks || '1'}
                        onChange={(event) => setForm({ ...form, marks: event.target.value })}
                      />
                    </label>
                    <label className="field-label">
                      Difficulty
                      <select
                        value={form.difficulty || 'medium'}
                        onChange={(event) => setForm({ ...form, difficulty: event.target.value })}
                      >
                        <option>easy</option>
                        <option>medium</option>
                        <option>hard</option>
                      </select>
                    </label>
                  </div>
                  {['single_choice', 'multi_choice'].includes(form.type || 'single_choice') && (
                    <>
                      <fieldset className="create-form">
                        <legend className="field-label">Options (2–6)</legend>
                        {['A', 'B', 'C', 'D', 'E', 'F'].map((label, index) => (
                          <label className="field-label" key={label}>
                            Option {label}
                            <input
                              required={index < 2}
                              value={form[`option${index}`] || ''}
                              onChange={(event) =>
                                setForm({ ...form, [`option${index}`]: event.target.value })
                              }
                            />
                          </label>
                        ))}
                      </fieldset>
                      <label className="field-label">
                        Correct option
                        {form.type === 'multi_choice'
                          ? 's (letters separated by commas)'
                          : ' (A–F)'}
                        <input
                          required
                          placeholder={form.type === 'multi_choice' ? 'A,C' : 'A'}
                          value={form.correct || ''}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              correct:
                                form.type === 'multi_choice'
                                  ? event.target.value.toUpperCase().replaceAll(' ', '')
                                  : event.target.value.toUpperCase(),
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                  {form.type === 'true_false' && (
                    <label className="field-label">
                      Correct answer
                      <select
                        value={form.correct || ''}
                        required
                        onChange={(event) => setForm({ ...form, correct: event.target.value })}
                      >
                        <option value="">Choose answer</option>
                        <option value="true">True</option>
                        <option value="false">False</option>
                      </select>
                    </label>
                  )}
                  {form.type === 'fill_blank' && (
                    <>
                      <label className="field-label">
                        Accepted answer
                        <input
                          required
                          value={form.answer || ''}
                          onChange={(event) => setForm({ ...form, answer: event.target.value })}
                        />
                      </label>
                      <label className="field-label">
                        Case-sensitive marking
                        <select
                          value={form.caseSensitive || 'false'}
                          onChange={(event) =>
                            setForm({ ...form, caseSensitive: event.target.value })
                          }
                        >
                          <option value="false">No</option>
                          <option value="true">Yes</option>
                        </select>
                      </label>
                    </>
                  )}
                  {form.type === 'matching' && (
                    <label className="field-label">
                      Pairs (one `left | right` pair per line)
                      <textarea
                        required
                        value={form.pairs || ''}
                        onChange={(event) => setForm({ ...form, pairs: event.target.value })}
                      />
                    </label>
                  )}
                  {form.type === 'ordering' && (
                    <label className="field-label">
                      Correct order (one item per line)
                      <textarea
                        required
                        value={form.order || ''}
                        onChange={(event) => setForm({ ...form, order: event.target.value })}
                      />
                    </label>
                  )}
                  {form.type === 'essay' && (
                    <p className="field-hint">
                      Essay answers stay at 0 until a teacher marks them from the Results screen.
                      You can award up to the marks set for the question.
                    </p>
                  )}
                  <label className="field-label">
                    Explanation (optional)
                    <textarea
                      rows={2}
                      value={form.explanation || ''}
                      onChange={(event) => setForm({ ...form, explanation: event.target.value })}
                    />
                  </label>
                  <DialogButtons
                    busy={busy}
                    close={() => setModal('')}
                    label={modal === 'questionEdit' ? 'Update question' : 'Save question'}
                  />
                </form>
              )}
              {modal === 'remark' && (
                <form className="create-form" onSubmit={previewRemark}>
                  <label className="field-label">
                    Exam
                    <select
                      required
                      value={form.examId || ''}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          examId: event.target.value,
                          questionId: '',
                          correctOptionIds: '',
                        })
                      }
                    >
                      <option value="">Choose exam</option>
                      {exams.map((exam) => (
                        <option key={exam.id} value={exam.id}>
                          {exam.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    Question
                    <select
                      required
                      value={form.questionId || ''}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          questionId: event.target.value,
                          correctOptionIds:
                            questions
                              .find((question) => question.id === event.target.value)
                              ?.options?.filter((option) => option.isCorrect)
                              .map((option) => option.id)
                              .join(',') || '',
                        })
                      }
                    >
                      <option value="">Choose question</option>
                      {questions.map((question) => (
                        <option key={question.id} value={question.id}>
                          {question.stem.slice(0, 100)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {questions
                    .find((question) => question.id === form.questionId)
                    ?.options?.map((option) => {
                      const ids = (form.correctOptionIds || '').split(',').filter(Boolean);
                      return (
                        <label className="field-label" key={option.id}>
                          <input
                            type="checkbox"
                            checked={ids.includes(option.id)}
                            onChange={(event) =>
                              setForm({
                                ...form,
                                correctOptionIds: event.target.checked
                                  ? [...ids, option.id].join(',')
                                  : ids.filter((id) => id !== option.id).join(','),
                              })
                            }
                          />{' '}
                          Correct: {option.label}. {option.body}
                        </label>
                      );
                    })}
                  {questions.find((question) => question.id === form.questionId)?.type ===
                    'fill_blank' && (
                    <>
                      <label className="field-label">
                        Accepted answer
                        <input
                          required
                          value={form.answer || ''}
                          onChange={(event) => setForm({ ...form, answer: event.target.value })}
                        />
                      </label>
                      <label className="field-label">
                        Case-sensitive
                        <select
                          value={form.caseSensitive || 'false'}
                          onChange={(event) =>
                            setForm({ ...form, caseSensitive: event.target.value })
                          }
                        >
                          <option value="false">No</option>
                          <option value="true">Yes</option>
                        </select>
                      </label>
                    </>
                  )}
                  <label className="field-label">
                    Reason for correction
                    <textarea
                      required
                      value={form.reason || ''}
                      onChange={(event) => setForm({ ...form, reason: event.target.value })}
                    />
                  </label>
                  <div className="dialog-actions">
                    <Button type="button" variant="outline" onClick={() => setModal('')}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={busy}>
                      {busy ? 'Preparing preview…' : 'Preview re-mark'}
                    </Button>
                  </div>
                  {remarkPreview && (
                    <>
                      <pre className="detail-pre">
                        {JSON.stringify(remarkPreview.changes ?? remarkPreview, null, 2)}
                      </pre>
                      <Button type="button" disabled={busy} onClick={() => void applyRemark()}>
                        Apply correction and re-mark
                      </Button>
                    </>
                  )}
                </form>
              )}
              {modal === 'exam' && (
                <form className="create-form" onSubmit={createRecord}>
                  <label className="field-label">
                    Title
                    <input
                      required
                      value={form.title || ''}
                      onChange={(event) => setForm({ ...form, title: event.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Subject
                    <select
                      required
                      value={form.subjectId || ''}
                      onChange={(event) => setForm({ ...form, subjectId: event.target.value })}
                    >
                      <option value="">Choose subject</option>
                      {subjects.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    Duration (minutes)
                    <input
                      type="number"
                      min="1"
                      max="300"
                      value={form.durationMin || '60'}
                      onChange={(event) => setForm({ ...form, durationMin: event.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Instructions
                    <textarea
                      rows={3}
                      value={form.instructions || ''}
                      onChange={(event) => setForm({ ...form, instructions: event.target.value })}
                    />
                  </label>
                  {(
                    [
                      ['shuffleQuestions', 'Shuffle question order'],
                      ['shuffleOptions', 'Shuffle answer choices'],
                      ['negativeMarking', 'Enable negative marking'],
                      ['showScoreToStudent', 'Show score to student'],
                    ] as const
                  ).map(([key, label]) => (
                    <label className="field-label" key={key}>
                      {label}
                      <select
                        value={form[key] || 'false'}
                        onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                      >
                        <option value="false">No</option>
                        <option value="true">Yes</option>
                      </select>
                    </label>
                  ))}
                  <label className="field-label">
                    Pass mark (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={form.passMarkPct || ''}
                      onChange={(event) => setForm({ ...form, passMarkPct: event.target.value })}
                    />
                  </label>
                  <DialogButtons busy={busy} close={() => setModal('')} label="Create draft" />
                </form>
              )}
              {modal === 'sitting' && (
                <form className="create-form" onSubmit={createRecord}>
                  <label className="field-label">
                    Exam
                    <select
                      required
                      value={form.examId || ''}
                      onChange={(event) => setForm({ ...form, examId: event.target.value })}
                    >
                      <option value="">Choose exam</option>
                      {exams.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    Class
                    <select
                      required
                      value={form.classId || ''}
                      onChange={(event) => setForm({ ...form, classId: event.target.value })}
                    >
                      <option value="">Choose class</option>
                      {classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    Opens at
                    <input
                      type="datetime-local"
                      required
                      value={form.windowStart || ''}
                      onChange={(event) => setForm({ ...form, windowStart: event.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Closes at
                    <input
                      type="datetime-local"
                      required
                      value={form.windowEnd || ''}
                      onChange={(event) => setForm({ ...form, windowEnd: event.target.value })}
                    />
                  </label>
                  <DialogButtons busy={busy} close={() => setModal('')} label="Schedule sitting" />
                </form>
              )}
              {modal === 'builder' && (
                <div className="create-form">
                  <p className="field-hint">
                    Paper total:{' '}
                    {paper.reduce(
                      (sum, item) =>
                        sum +
                        (item.marksOverride ??
                          questions.find((question) => question.id === item.questionId)?.marks ??
                          0),
                      0,
                    )}{' '}
                    marks. Only approved questions from this exam’s subject can be added.
                  </p>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Position</th>
                          <th>Question</th>
                          <th>Marks</th>
                          <th>Move</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {paper.map((item, index) => (
                          <tr key={item.questionId}>
                            <td>{item.position}</td>
                            <td>
                              {questions.find((q) => q.id === item.questionId)?.stem ||
                                shortId(item.questionId)}
                            </td>
                            <td>
                              {item.marksOverride ??
                                questions.find((q) => q.id === item.questionId)?.marks ??
                                '—'}
                            </td>
                            <td className="row-actions">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy || index === 0}
                                onClick={() => {
                                  const next = [...paper];
                                  [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                                  void savePaper(next);
                                }}
                              >
                                ↑
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy || index === paper.length - 1}
                                onClick={() => {
                                  const next = [...paper];
                                  [next[index + 1], next[index]] = [next[index]!, next[index + 1]!];
                                  void savePaper(next);
                                }}
                              >
                                ↓
                              </Button>
                            </td>
                            <td>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void removeQuestion(item.questionId)}
                              >
                                Remove
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {questions
                    .filter(
                      (item) =>
                        item.status === 'approved' &&
                        item.subjectId === selectedExam?.subjectId &&
                        !paper.some((q) => q.questionId === item.id),
                    )
                    .slice(0, 30)
                    .map((item) => (
                      <div
                        className="flex items-center justify-between gap-2 border-b py-2 text-sm"
                        key={item.id}
                      >
                        <span className="truncate">{item.stem}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void addQuestion(item.id)}
                        >
                          Add
                        </Button>
                      </div>
                    ))}
                  <div className="dialog-actions">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setPreviewIndex(0);
                        setModal('preview');
                      }}
                    >
                      Student preview
                    </Button>
                    <Button variant="outline" onClick={() => setModal('')}>
                      Close
                    </Button>
                  </div>
                </div>
              )}
              {modal === 'preview' && (
                <div className="create-form">
                  {paper.length ? (
                    (() => {
                      const item = paper[previewIndex];
                      if (!item) return <p>Question preview unavailable.</p>;
                      const question = questions.find((entry) => entry.id === item.questionId);
                      if (!question) return <p>Question preview unavailable.</p>;
                      return (
                        <article className="preview-question">
                          <p className="page-kicker">
                            QUESTION {previewIndex + 1} OF {paper.length} ·{' '}
                            {item.marksOverride ?? question.marks} MARKS
                          </p>
                          <h3>{question.stem}</h3>
                          {question.options?.map((option) => (
                            <label className="preview-option" key={option.id}>
                              <input
                                type={question.type === 'multi_choice' ? 'checkbox' : 'radio'}
                                name={`preview-${question.id}`}
                              />
                              {option.label}. {option.body}
                            </label>
                          ))}
                          {question.type === 'essay' && (
                            <textarea rows={5} placeholder="Student response" />
                          )}
                        </article>
                      );
                    })()
                  ) : (
                    <p>Add questions to the paper to preview it.</p>
                  )}
                  <div className="dialog-actions">
                    <Button
                      variant="outline"
                      disabled={previewIndex === 0}
                      onClick={() => setPreviewIndex(Math.max(0, previewIndex - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      disabled={previewIndex >= paper.length - 1}
                      onClick={() => setPreviewIndex(Math.min(paper.length - 1, previewIndex + 1))}
                    >
                      Next
                    </Button>
                    <Button onClick={() => setModal('builder')}>Back to builder</Button>
                  </div>
                </div>
              )}
              {modal === 'stats' && (
                <div className="create-form">
                  <pre className="detail-pre">{JSON.stringify(examStats, null, 2)}</pre>
                  <div className="dialog-actions">
                    <Button onClick={() => setModal('')}>Close</Button>
                  </div>
                </div>
              )}
              {modal === 'result' && (
                <div className="create-form">
                  <div className="result-summary">
                    <div>
                      <span>Student</span>
                      <strong>
                        {String(
                          (detail?.student as Row | undefined)?.fullName ||
                            (detail?.student as Row | undefined)?.admissionNo ||
                            'Student',
                        )}
                      </strong>
                    </div>
                    <div>
                      <span>Score</span>
                      <strong>
                        {String(detail?.score ?? '—')} / {String(detail?.maxScore ?? '—')}
                      </strong>
                    </div>
                    <div>
                      <span>Status</span>
                      <strong>{String(detail?.status || '—')}</strong>
                    </div>
                  </div>
                  <h3 className="font-semibold">Answers and marking</h3>
                  {list<Row>(detail?.answers).map((answer, index) => {
                    const question = answer.question as Question | undefined;
                    const isEssay = question?.type === 'essay';
                    const marks = Number(answer.marks ?? 0);
                    const max = Number(answer.maxMarks ?? question?.marks ?? 0);
                    return (
                      <article className="answer-review" key={String(answer.questionId)}>
                        <div className="answer-review-top">
                          <Badge
                            variant={isEssay ? 'secondary' : answer.correct ? 'success' : 'outline'}
                          >
                            {question?.type?.replaceAll('_', ' ') || 'Answer'}
                          </Badge>
                          <span>
                            Question {index + 1} · {marks} / {max} marks
                          </span>
                        </div>
                        <h4>
                          {question?.stem || `Question ${shortId(String(answer.questionId))}`}
                        </h4>
                        <div className="student-answer">
                          <span>Student response</span>
                          <p>
                            {typeof answer.answer === 'string'
                              ? answer.answer
                              : JSON.stringify(answer.answer ?? 'No response')}
                          </p>
                        </div>
                        {isEssay && (
                          <div className="essay-mark-form">
                            <label className="field-label">
                              Awarded marks
                              <input
                                aria-label={`Marks for question ${index + 1}`}
                                type="number"
                                min="0"
                                max={max}
                                step="0.25"
                                value={String(answer.markInput ?? marks)}
                                onChange={(event) =>
                                  setDetail((current) =>
                                    current
                                      ? {
                                          ...current,
                                          answers: list<Row>(current.answers).map((item) =>
                                            item.questionId === answer.questionId
                                              ? { ...item, markInput: event.target.value }
                                              : item,
                                          ),
                                        }
                                      : current,
                                  )
                                }
                              />
                            </label>
                            <label className="field-label">
                              Teacher feedback (optional)
                              <textarea
                                rows={2}
                                value={String(answer.commentInput ?? '')}
                                onChange={(event) =>
                                  setDetail((current) =>
                                    current
                                      ? {
                                          ...current,
                                          answers: list<Row>(current.answers).map((item) =>
                                            item.questionId === answer.questionId
                                              ? { ...item, commentInput: event.target.value }
                                              : item,
                                          ),
                                        }
                                      : current,
                                  )
                                }
                              />
                            </label>
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => void markEssay(answer)}
                            >
                              {busy ? 'Saving…' : 'Save essay mark'}
                            </Button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                  {!list<Row>(detail?.answers).length && (
                    <p className="empty-row">No answers were recorded for this result.</p>
                  )}
                  <div className="dialog-actions">
                    <Button onClick={() => setModal('')}>Close</Button>
                  </div>
                </div>
              )}
              {modal === 'import' && (
                <form className="create-form" onSubmit={createRecord}>
                  <p className="field-hint">
                    CSV, XLSX, or DOCX. Maximum file size 10 MB and 200 questions per upload. Rows
                    are validated before confirmation.
                  </p>
                  <label className="field-label">
                    Question file
                    <input
                      type="file"
                      accept=".csv,.xlsx,.docx"
                      required
                      onChange={(event) => setFile(event.target.files?.[0] || null)}
                    />
                  </label>
                  <DialogButtons busy={busy} close={() => setModal('')} label="Upload file" />
                </form>
              )}
              {modal === 'importReview' && (
                <div className="create-form">
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Row</th>
                          <th>Status</th>
                          <th>Validation</th>
                          <th>Parsed question JSON</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importRows.map((row) => {
                          const id = String(row.id);
                          const errors = Array.isArray(row.errors)
                            ? (row.errors as Array<{ message?: string }>)
                            : [];
                          return (
                            <tr key={id}>
                              <td>{String(row.rowNo ?? '—')}</td>
                              <td>
                                <Badge
                                  variant={
                                    row.status === 'ok' || row.status === 'imported'
                                      ? 'success'
                                      : 'secondary'
                                  }
                                >
                                  {String(row.status || 'unknown')}
                                </Badge>
                              </td>
                              <td>
                                {errors
                                  .map((item) => item.message)
                                  .filter(Boolean)
                                  .join('; ') || 'Valid'}
                              </td>
                              <td>
                                <textarea
                                  rows={5}
                                  aria-label={`Parsed data for row ${String(row.rowNo ?? '')}`}
                                  value={String(
                                    row.editor ?? JSON.stringify(row.parsed || {}, null, 2),
                                  )}
                                  onChange={(event) =>
                                    setImportRows(
                                      importRows.map((current) =>
                                        current.id === row.id
                                          ? { ...current, editor: event.target.value }
                                          : current,
                                      ),
                                    )
                                  }
                                />
                              </td>
                              <td className="row-actions">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => void saveImportRow(row)}
                                >
                                  Save fix
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => void skipImportRow(id)}
                                >
                                  Skip
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                        {!importRows.length && (
                          <tr>
                            <td colSpan={5} className="empty-row">
                              No rows returned. The file may still be parsing; refresh the job in a
                              moment.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="dialog-actions">
                    <Button variant="outline" onClick={() => setModal('')}>
                      Close
                    </Button>
                    <Button
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await api(`/imports/${activeImportId}/confirm`, { method: 'POST' });
                          setModal('');
                          await refresh('imports');
                          setNotice('Valid question rows imported.');
                        } catch (caught) {
                          setError((caught as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Confirm valid rows
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}

function Stat({
  title,
  value,
  icon: Icon,
  onClick,
}: {
  title: string;
  value: number;
  icon: typeof LayoutDashboard;
  onClick: () => void;
}) {
  return (
    <Card className="stat-card">
      <CardContent className="stat-content">
        <div className="stat-top">
          <span className="stat-icon stat-blue">
            <Icon size={18} />
          </span>
          <button className="stat-link" onClick={onClick} aria-label={`Open ${title}`}>
            <ArrowRight size={16} />
          </button>
        </div>
        <p>{title}</p>
        <div className="stat-value-row">
          <strong>{value}</strong>
        </div>
      </CardContent>
    </Card>
  );
}
function SearchInput({
  search,
  setSearch,
}: {
  search: string;
  setSearch: (value: string) => void;
}) {
  return (
    <label className="search-box">
      <Search size={15} />
      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search…"
      />
    </label>
  );
}
function Table({
  title,
  headers,
  rows,
  empty,
  loading,
  search,
  setSearch,
}: {
  title: string;
  headers: string[];
  rows: Array<Row | Question>;
  empty: string;
  loading: boolean;
  search: string;
  setSearch: (value: string) => void;
}) {
  return (
    <Card className="data-card">
      <CardHeader className="data-toolbar">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{rows.length} records in your workspace.</CardDescription>
        </div>
        <SearchInput search={search} setSearch={setSearch} />
      </CardHeader>
      <CardContent className="table-wrap">
        <table>
          <thead>
            <tr>
              {headers.map((header) => (
                <th key={header}>
                  {header
                    .replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)
                    .replaceAll('_', ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="empty-row" colSpan={headers.length}>
                  Loading…
                </td>
              </tr>
            ) : rows.length ? (
              rows.map((row, index) => {
                const record = row as Row;
                return (
                  <tr key={String(record.id || index)}>
                    {headers.map((header) => (
                      <td key={header}>
                        {header === 'stem'
                          ? String(record[header] || '').slice(0, 120)
                          : record[header] === undefined
                            ? '—'
                            : String(record[header])}
                      </td>
                    ))}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={headers.length} className="empty-row">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
function DialogButtons({
  busy,
  close,
  label,
}: {
  busy: boolean;
  close: () => void;
  label: string;
}) {
  return (
    <div className="dialog-actions">
      <Button type="button" variant="outline" onClick={close}>
        Cancel
      </Button>
      <Button type="submit" disabled={busy}>
        {busy ? 'Saving…' : label}
      </Button>
    </div>
  );
}
