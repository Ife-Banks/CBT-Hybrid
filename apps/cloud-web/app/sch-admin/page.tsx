'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { SecuritySetup } from '@/components/security-setup';

type SchoolUser = {
  id: string;
  role: string;
  full_name: string;
  totp_enabled: boolean;
  school?: { id: string; code: string; name: string };
  must_change_password?: boolean;
};
type Dashboard = {
  results: { awaitingReview: number; awaitingRelease: number; released: number };
  sittings: { total: number; upcoming: number; completed: number };
  pendingInvitations: number;
  activeImports: number;
  lastSyncedAt: string | null;
  exams: Array<{ id: string; title: string; subject: string | null; classes: number }>;
  studentCount?: number;
};
type Branding = {
  school_name: string | null;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
};
type Settings = { branding: Branding; [key: string]: unknown };
type Section =
  | 'overview'
  | 'students'
  | 'guardians'
  | 'invitations'
  | 'classes'
  | 'levels'
  | 'subjects'
  | 'assignments'
  | 'exams'
  | 'sittings'
  | 'results'
  | 'imports'
  | 'notifications'
  | 'audit'
  | 'grade-scale'
  | 'settings';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:3000/api/v1' : '/api/v1')
).replace(/\/$/, '');
const APP_BASE_DOMAIN = process.env.NEXT_PUBLIC_APP_BASE_DOMAIN || 'cbt.app';

const navigation: Array<{
  label: string;
  items: Array<{ id: Section; label: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    label: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'students', label: 'Students', icon: GraduationCap },
      { id: 'guardians', label: 'Guardians', icon: Users },
      { id: 'invitations', label: 'Invitations', icon: ArrowDownToLine },
    ],
  },
  {
    label: 'Academics',
    items: [
      { id: 'classes', label: 'Classes', icon: BookOpenCheck },
      { id: 'levels', label: 'Levels', icon: GraduationCap },
      { id: 'subjects', label: 'Subjects', icon: ClipboardList },
      { id: 'assignments', label: 'Teacher assignments', icon: Users },
    ],
  },
  {
    label: 'Assessments',
    items: [
      { id: 'exams', label: 'Exams', icon: ClipboardList },
      { id: 'sittings', label: 'Sittings', icon: CalendarDays },
      { id: 'results', label: 'Results', icon: Check },
    ],
  },
  {
    label: 'Administration',
    items: [
      { id: 'imports', label: 'Imports', icon: ArrowDownToLine },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'audit', label: 'Audit log', icon: ShieldCheck },
      { id: 'grade-scale', label: 'Grade scale', icon: Settings2 },
      { id: 'settings', label: 'School settings', icon: Settings2 },
    ],
  },
];

const sectionEndpoints: Partial<
  Record<Section, { path: string; title: string; description: string; empty: string }>
> = {
  students: {
    path: '/users/students',
    title: 'Students',
    description: 'School roster and student records.',
    empty: 'No students have been added yet.',
  },
  guardians: {
    path: '/users/guardians',
    title: 'Guardians',
    description: 'Parents and guardians linked to students.',
    empty: 'No guardians have been added yet.',
  },
  invitations: {
    path: '/users/invitations',
    title: 'Invitations',
    description: 'Staff and parent invitations for your school.',
    empty: 'No invitations to show.',
  },
  classes: {
    path: '/exams/classes',
    title: 'Classes',
    description: 'Manage the classes that sit exams.',
    empty: 'No classes have been added yet.',
  },
  levels: {
    path: '/questions/levels',
    title: 'Levels',
    description: 'Manage school levels used for classes and question banks.',
    empty: 'No levels have been added yet.',
  },
  subjects: {
    path: '/questions/subjects',
    title: 'Subjects',
    description: 'Subjects available to teachers and exams.',
    empty: 'No subjects have been added yet.',
  },
  assignments: {
    path: '/class-subjects',
    title: 'Teacher assignments',
    description:
      'Assign teachers to the classes and subjects they teach. These assignments scope teacher results and essay marking.',
    empty: 'No teacher course assignments yet.',
  },
  exams: {
    path: '/exams',
    title: 'Exams',
    description: 'Question papers and exam lifecycle.',
    empty: 'No exams have been created yet.',
  },
  sittings: {
    path: '/exams/sittings',
    title: 'Exam sittings',
    description: 'Scheduled and completed sittings.',
    empty: 'No sittings are scheduled.',
  },
  results: {
    path: '/results',
    title: 'Results',
    description: 'Review, release, and track student results.',
    empty: 'No results are available yet.',
  },
  imports: {
    path: '/imports',
    title: 'Imports',
    description: 'Upload rosters and review import jobs before committing records.',
    empty: 'No import jobs yet.',
  },
  notifications: {
    path: '/notifications/log',
    title: 'Notifications',
    description: 'Delivery history and school message usage.',
    empty: 'No notifications have been sent.',
  },
  audit: {
    path: '/audit-logs',
    title: 'Audit log',
    description: 'A read-only record of administrative changes in this school.',
    empty: 'No audit activity found.',
  },
};

function readCookie(name: string) {
  if (typeof document === 'undefined') return '';
  return (
    document.cookie
      .split('; ')
      .find((part) => part.startsWith(`${name}=`))
      ?.slice(name.length + 1) || ''
  );
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const csrf =
    method === 'GET' || method === 'HEAD' ? '' : decodeURIComponent(readCookie('cbt_csrf'));
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  if (csrf) headers.set('X-CSRF-Token', csrf);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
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
    const problem = data as { detail?: string; message?: string; title?: string } | null;
    throw new Error(
      problem?.detail ||
        problem?.message ||
        problem?.title ||
        `Request failed (${response.status})`,
    );
  }
  return data as T;
}

function formatDate(value: string | null) {
  if (!value) return 'No sync recorded';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

function display(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export default function SchoolAdminPage() {
  const [user, setUser] = useState<SchoolUser | null>(null);
  const [section, setSection] = useState<Section>('overview');
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [rows, setRows] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(false);
  const [sectionLoading, setSectionLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [pageError, setPageError] = useState('');
  const [notice, setNotice] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [signIn, setSignIn] = useState({ identifier: '', password: '', totp: '' });
  const [branding, setBranding] = useState<Branding>({
    school_name: null,
    logo_url: null,
    primary_color: '#2563eb',
    secondary_color: '#0f172a',
  });
  const [schoolDomain, setSchoolDomain] = useState({ subdomain: '', enabled: false });
  const [domainSaving, setDomainSaving] = useState(false);
  const [gradeScale, setGradeScale] = useState<{
    name?: string;
    bands: Array<{ min: number; max: number; grade: string; remark?: string }>;
  }>({ bands: [] });

  const loadDashboard = useCallback(async () => {
    setPageError('');
    const [data, students] = await Promise.all([
      request<Dashboard>('/dashboard/admin'),
      request<unknown[]>('/users/students').catch(() => []),
    ]);
    setDashboard({ ...data, studentCount: students.length });
  }, []);

  const loadSection = useCallback(
    async (next: Section) => {
      setSection(next);
      setPageError('');
      setNotice('');
      setMobileNav(false);
      if (next === 'overview') {
        await loadDashboard().catch((error: Error) => setPageError(error.message));
        return;
      }
      if (next === 'settings') {
        setSectionLoading(true);
        try {
          const [schoolSettings, domain] = await Promise.all([
            request<Settings>('/settings'),
            request<{ subdomain: string | null; enabled: boolean }>('/settings/domain'),
          ]);
          setBranding(schoolSettings.branding);
          setSchoolDomain({ subdomain: domain.subdomain || '', enabled: domain.enabled });
        } catch (error) {
          setPageError((error as Error).message);
        } finally {
          setSectionLoading(false);
        }
        return;
      }
      if (next === 'grade-scale') {
        setSectionLoading(true);
        try {
          setGradeScale(await request('/grade-scale'));
        } catch (error) {
          setPageError((error as Error).message);
        } finally {
          setSectionLoading(false);
        }
        return;
      }
      const endpoint = sectionEndpoints[next];
      if (!endpoint) return;
      setSectionLoading(true);
      try {
        const result = await request<unknown>(endpoint.path);
        const envelope =
          result && typeof result === 'object' && !Array.isArray(result)
            ? (result as Record<string, unknown>)
            : null;
        const data = envelope
          ? (envelope.data ?? envelope.jobs ?? envelope.items ?? result)
          : result;
        setRows(Array.isArray(data) ? data : data ? [data] : []);
      } catch (error) {
        setRows([]);
        setPageError((error as Error).message);
      } finally {
        setSectionLoading(false);
      }
    },
    [loadDashboard],
  );

  useEffect(() => {
    let active = true;
    request<{ user: SchoolUser }>('/auth/me')
      .then(async (result) => {
        if (!active) return;
        if (result.user.role !== 'school_admin')
          throw new Error('This portal is for School Admin accounts.');
        setUser(result.user);
        if (!result.user.totp_enabled) return;
        const tenant = await request<{ tenant: { name: string; branding?: Branding } | null }>(
          '/tenant',
        ).catch(() => ({ tenant: null }));
        if (active && tenant.tenant?.branding) setBranding(tenant.tenant.branding);
        await loadDashboard();
      })
      .catch((error: Error) => {
        if (active && !error.message.includes('(401)')) setAuthError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  async function onSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const result = await request<{ user: SchoolUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(signIn),
      });
      if (result.user.role !== 'school_admin')
        throw new Error('This portal is for School Admin accounts.');
      setUser(result.user);
      if (result.user.totp_enabled) await loadDashboard();
    } catch (error) {
      setAuthError((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function onSignOut() {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {
      /* Clear the local view if the session has expired. */
    }
    setUser(null);
    setDashboard(null);
    setSection('overview');
  }

  async function onSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setPageError('');
    try {
      const saved = await request<Settings>('/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          branding: {
            ...branding,
            school_name: branding.school_name?.trim() || null,
            logo_url: branding.logo_url?.trim() || null,
          },
        }),
      });
      setBranding(saved.branding);
      setNotice('School appearance saved.');
    } catch (error) {
      setPageError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function onSaveDomain(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDomainSaving(true);
    setPageError('');
    setNotice('');
    try {
      const saved = await request<{ subdomain: string | null; enabled: boolean }>(
        '/settings/domain',
        {
          method: 'PATCH',
          body: JSON.stringify({ subdomain: schoolDomain.enabled ? schoolDomain.subdomain : null }),
        },
      );
      setSchoolDomain({ subdomain: saved.subdomain || '', enabled: saved.enabled });
      setNotice('School domain saved.');
    } catch (error) {
      setPageError((error as Error).message);
    } finally {
      setDomainSaving(false);
    }
  }

  async function onImportFile(kind: string, file: File) {
    const form = new FormData();
    form.set('kind', kind);
    form.set('file', file);
    await request('/imports', { method: 'POST', body: form });
    await loadSection('imports');
    setNotice('Import uploaded. The server is validating the file.');
  }

  async function onImportAction(id: string, action: 'confirm' | 'cancel') {
    if (action === 'cancel' && !window.confirm('Cancel this import job?')) return;
    await request(`/imports/${id}${action === 'confirm' ? '/confirm' : ''}`, {
      method: action === 'confirm' ? 'POST' : 'DELETE',
    });
    await loadSection('imports');
    setNotice(action === 'confirm' ? 'Valid import rows were committed.' : 'Import job cancelled.');
  }

  async function onNotificationRetry(id: string) {
    await request(`/notifications/${id}/retry`, { method: 'POST' });
    await loadSection('notifications');
    setNotice('Notification retry queued.');
  }

  async function onSaveGradeScale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setPageError('');
    setNotice('');
    try {
      setGradeScale(
        await request('/grade-scale', { method: 'PUT', body: JSON.stringify(gradeScale) }),
      );
      setNotice('Grade scale saved.');
    } catch (error) {
      setPageError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function onCreateRecord(target: Section, values: Record<string, string>) {
    const endpoint = sectionEndpoints[target];
    if (!endpoint) return;
    const body: Record<string, unknown> = { ...values };
    if (target === 'students' && !body.gender) delete body.gender;
    if (target === 'guardians') {
      if (!body.email) delete body.email;
      if (!body.phoneE164) delete body.phoneE164;
    }
    if (target === 'invitations') {
      body.kind ||= 'staff';
      body.channel ||= 'email';
    }
    if (target === 'classes') body.section ||= 'secondary';
    if (target === 'levels') {
      body.sortOrder = Number(body.sortOrder || 0);
      if (!body.section) delete body.section;
      delete body.code;
    }
    if (target === 'subjects') {
      if (!body.code) delete body.code;
      body.section ||= 'both';
    }
    if (target === 'exams') {
      body.durationMin = Number(body.durationMin || 60);
      body.kind ||= 'exam';
    }
    if (target === 'sittings') {
      body.extraTimeMin = Number(body.extraTimeMin || 0);
    }
    await request(endpoint.path, { method: 'POST', body: JSON.stringify(body) });
    await loadSection(target);
    setNotice(`${endpoint.title.replace(/s$/, '')} created.`);
  }

  async function onResultAction(action: 'review' | 'release', ids: string[]) {
    if (
      action === 'release' &&
      !window.confirm(
        `Release ${ids.length} selected result${ids.length === 1 ? '' : 's'} to parents?`,
      )
    )
      return;
    const body = { result_ids: ids, ...(action === 'release' ? { notify: true } : {}) };
    const headers = action === 'release' ? { 'Idempotency-Key': crypto.randomUUID() } : undefined;
    await request(`/results/${action}`, { method: 'POST', body: JSON.stringify(body), headers });
    await loadSection('results');
    setNotice(
      action === 'review'
        ? 'Selected results marked for review.'
        : 'Selected results released to parents.',
    );
  }

  async function onSittingAction(action: 'open' | 'close' | 'cancel', id: string) {
    if (
      action === 'close' &&
      !window.confirm('Close this sitting? Students currently taking the exam may be interrupted.')
    )
      return;
    if (action === 'cancel' && !window.confirm('Cancel this sitting?')) return;
    await request(`/exams/sittings/${id}/${action}`, { method: 'POST' });
    await loadSection('sittings');
    setNotice(
      `Sitting ${action === 'open' ? 'opened' : action === 'close' ? 'closed' : 'cancelled'}.`,
    );
  }

  const schoolName = branding.school_name || user?.school?.name || 'Your school';
  const initials = (user?.full_name || 'School Admin')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  const currentEndpoint = sectionEndpoints[section];
  const filteredRows = useMemo(
    () =>
      rows.filter((entry) => JSON.stringify(entry).toLowerCase().includes(search.toLowerCase())),
    [rows, search],
  );
  const headers =
    section === 'results'
      ? ['studentId', 'examId', 'score', 'maxScore', 'percent', 'grade', 'status']
      : filteredRows.length && typeof filteredRows[0] === 'object' && filteredRows[0]
        ? Object.keys(filteredRows[0]).slice(0, 5)
        : [];

  if (loading && !user)
    return (
      <div
        role="status"
        aria-live="polite"
        className="grid min-h-screen place-items-center text-sm text-muted-foreground"
      >
        Loading your school portal…
      </div>
    );
  if (!user)
    return (
      <main className="login-layout">
        <section className="login-story">
          <div className="brand-lockup">
            <span className="brand-mark">
              <GraduationCap size={23} />
            </span>
            <span>
              School<span className="brand-light">desk</span>
            </span>
          </div>
          <div>
            <Badge>CBT SCHOOL MANAGEMENT</Badge>
            <h1>Good schools run on clear information.</h1>
            <p>Manage learning, exams, and results in one place built for your school team.</p>
          </div>
          <div className="login-story-foot">
            <ShieldCheck size={17} /> Your school workspace is private to your school.
          </div>
        </section>
        <section className="login-panel">
          <Card className="login-card">
            <CardHeader>
              <CardTitle className="text-2xl">Welcome back</CardTitle>
              <CardDescription>Sign in with your School Admin account.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={onSignIn}>
                <label className="field-label">
                  Email or phone
                  <input
                    autoComplete="username"
                    value={signIn.identifier}
                    onChange={(event) => setSignIn({ ...signIn, identifier: event.target.value })}
                    required
                  />
                </label>
                <label className="field-label">
                  Password
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={signIn.password}
                    onChange={(event) => setSignIn({ ...signIn, password: event.target.value })}
                    required
                  />
                </label>
                <label className="field-label">
                  Authenticator or recovery code
                  <input
                    autoComplete="one-time-code"
                    value={signIn.totp}
                    onChange={(event) => setSignIn({ ...signIn, totp: event.target.value })}
                  />
                </label>
                {authError && (
                  <p className="error-box" role="alert">
                    {authError}
                  </p>
                )}
                <Button className="w-full" type="submit" disabled={loading}>
                  {loading ? 'Signing in…' : 'Sign in'}
                  <ArrowRight size={16} />
                </Button>
              </form>
            </CardContent>
          </Card>
          <p className="login-help">
            Need help accessing your school account? Contact your school administrator.
          </p>
        </section>
      </main>
    );
  if (user.role === 'school_admin' && !user.totp_enabled)
    return <SecuritySetup name={user.full_name} />;

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <div className="admin-shell">
        <aside className={cn('sidebar', mobileNav && 'sidebar-open')}>
          <div className="sidebar-brand">
            <span className="brand-mark">
              <GraduationCap size={21} />
            </span>
            <span>
              School<span className="brand-light">desk</span>
            </span>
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
              <AvatarFallback>{schoolName.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p>{schoolName}</p>
              <span>School workspace</span>
            </div>
            <ChevronDown size={15} />
          </div>
          <nav id="portal-navigation" className="nav-groups" aria-label="School administration">
            {navigation.map((group) => (
              <div className="nav-group" key={group.label}>
                <p className="nav-label">{group.label}</p>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    aria-current={section === item.id ? 'page' : undefined}
                    className={cn('nav-item', section === item.id && 'nav-item-active')}
                    onClick={() => void loadSection(item.id)}
                  >
                    <item.icon size={17} strokeWidth={1.9} />
                    <span>{item.label}</span>
                    {item.id === 'results' && dashboard?.results.awaitingReview ? (
                      <Badge className="ml-auto">{dashboard.results.awaitingReview}</Badge>
                    ) : null}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="help-card">
              <span className="help-icon">
                <Activity size={17} />
              </span>
              <div>
                <strong>Need a hand?</strong>
                <p>Visit the help centre</p>
              </div>
              <ArrowRight size={15} />
            </div>
            <button className="profile-row" onClick={() => void onSignOut()}>
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <span className="profile-copy">
                <strong>{user.full_name}</strong>
                <small>School Admin · Sign out</small>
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
                School workspace <span>/</span>{' '}
                <strong>
                  {currentEndpoint?.title ||
                    (section === 'settings' ? 'School settings' : 'Overview')}
                </strong>
              </span>
            </div>
            <div className="topbar-actions">
              <span className="sync-label">
                <span className="sync-dot" /> Synced{' '}
                {dashboard?.lastSyncedAt ? formatDate(dashboard.lastSyncedAt) : '—'}
              </span>
              <Button variant="ghost" size="icon" aria-label="Notifications">
                <Bell size={18} />
              </Button>
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            </div>
          </header>
          <main id="main-content" tabIndex={-1} className="content-area">
            <div className="page-title-row">
              <div>
                <p className="page-kicker">
                  {section === 'overview' ? 'YOUR SCHOOL AT A GLANCE' : 'SCHOOL ADMINISTRATION'}
                </p>
                <h1>
                  {currentEndpoint?.title ||
                    (section === 'settings' ? 'School settings' : 'Overview')}
                </h1>
                <p className="page-subtitle">
                  {currentEndpoint?.description ||
                    (section === 'settings'
                      ? 'Manage your school identity, theme, and operational preferences.'
                      : 'Here’s what’s happening across your school today.')}
                </p>
              </div>
            </div>
            {pageError && (
              <div className="error-box page-error" role="alert">
                {pageError}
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
            {section === 'overview' && <Overview dashboard={dashboard} onOpen={loadSection} />}
            {section === 'settings' && (
              <SettingsPanel
                branding={branding}
                setBranding={setBranding}
                saving={saving}
                onSubmit={onSaveSettings}
                notice={notice}
                schoolDomain={schoolDomain}
                setSchoolDomain={setSchoolDomain}
                domainSaving={domainSaving}
                onSaveDomain={onSaveDomain}
              />
            )}
            {section === 'grade-scale' && (
              <GradeScalePanel
                value={gradeScale}
                setValue={setGradeScale}
                loading={sectionLoading}
                saving={saving}
                onSubmit={onSaveGradeScale}
              />
            )}
            {section === 'imports' && (
              <ImportsPanel
                rows={filteredRows}
                loading={sectionLoading}
                onRefresh={() => void loadSection('imports')}
                onUpload={onImportFile}
                onAction={onImportAction}
              />
            )}
            {section === 'assignments' && (
              <TeacherAssignmentsPanel onChange={() => void loadSection('assignments')} />
            )}
            {currentEndpoint &&
              !['settings', 'grade-scale', 'imports', 'assignments'].includes(section) && (
                <DataPanel
                  section={section}
                  title={currentEndpoint.title}
                  empty={currentEndpoint.empty}
                  rows={filteredRows}
                  headers={headers}
                  loading={sectionLoading}
                  search={search}
                  setSearch={setSearch}
                  onRefresh={() => void loadSection(section)}
                  onCreate={onCreateRecord}
                  onResultAction={onResultAction}
                  onSittingAction={onSittingAction}
                  onNotificationRetry={onNotificationRetry}
                />
              )}
          </main>
        </div>
      </div>
    </>
  );
}

function TeacherAssignmentsPanel({ onChange }: { onChange: () => void }) {
  const [assignments, setAssignments] = useState<
    Array<{
      classId: string;
      className: string;
      subjectId: string;
      subjectName: string;
      teacherId: string;
      teacherName: string;
    }>
  >([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [teachers, setTeachers] = useState<Array<{ id: string; fullName: string }>>([]);
  const [value, setValue] = useState({ classId: '', subjectId: '', teacherId: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const unpack = <T,>(response: unknown): T[] => {
    const data =
      response && typeof response === 'object' && !Array.isArray(response)
        ? (response as { data?: unknown }).data
        : response;
    return Array.isArray(data) ? (data as T[]) : [];
  };
  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [assignmentsData, classesData, subjectsData, teachersData] = await Promise.all([
        request('/class-subjects'),
        request('/exams/classes'),
        request('/questions/subjects'),
        request('/class-subjects/teachers'),
      ]);
      setAssignments(unpack(assignmentsData));
      setClasses(unpack(classesData));
      setSubjects(unpack(subjectsData));
      setTeachers(unpack(teachersData));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await request('/class-subjects', { method: 'POST', body: JSON.stringify(value) });
      setValue({ classId: '', subjectId: '', teacherId: '' });
      await reload();
      onChange();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function remove(item: (typeof assignments)[number]) {
    if (
      !window.confirm(`Remove ${item.teacherName} from ${item.subjectName} in ${item.className}?`)
    )
      return;
    setSaving(true);
    setError('');
    try {
      await request('/class-subjects', {
        method: 'DELETE',
        body: JSON.stringify({
          classId: item.classId,
          subjectId: item.subjectId,
          teacherId: item.teacherId,
        }),
      });
      await reload();
      onChange();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="dashboard-lower">
      <Card className="settings-card">
        <CardHeader>
          <CardTitle>Assign a course</CardTitle>
          <CardDescription>
            Teachers can see and mark results for the class and subject combinations assigned here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="create-form" onSubmit={assign}>
            <label className="field-label">
              Class
              <select
                required
                value={value.classId}
                onChange={(event) => setValue({ ...value, classId: event.target.value })}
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
              Subject
              <select
                required
                value={value.subjectId}
                onChange={(event) => setValue({ ...value, subjectId: event.target.value })}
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
              Teacher
              <select
                required
                value={value.teacherId}
                onChange={(event) => setValue({ ...value, teacherId: event.target.value })}
              >
                <option value="">Choose teacher</option>
                {teachers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.fullName}
                  </option>
                ))}
              </select>
            </label>
            {error && (
              <p className="error-box" role="alert">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={saving || !classes.length || !subjects.length || !teachers.length}
            >
              <Plus size={15} />
              {saving ? 'Saving…' : 'Assign teacher'}
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card className="data-card">
        <CardHeader className="data-toolbar">
          <div>
            <CardTitle>Current assignments</CardTitle>
            <CardDescription>{assignments.length} class and subject assignments</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => void reload()}>
            Refresh
          </Button>
        </CardHeader>
        <CardContent className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Class</th>
                <th>Subject</th>
                <th>Teacher</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="empty-row">
                    Loading assignments…
                  </td>
                </tr>
              ) : assignments.length ? (
                assignments.map((item) => (
                  <tr key={`${item.classId}-${item.subjectId}-${item.teacherId}`}>
                    <td>{item.className}</td>
                    <td>{item.subjectName}</td>
                    <td>{item.teacherName}</td>
                    <td>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        onClick={() => void remove(item)}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="empty-row">
                    No assignments yet. Add the first course assignment above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function Overview({
  dashboard,
  onOpen,
}: {
  dashboard: Dashboard | null;
  onOpen: (section: Section) => Promise<void>;
}) {
  const stats = [
    {
      label: 'Students',
      value: dashboard?.studentCount ?? '—',
      note: 'View school roster',
      icon: GraduationCap,
      target: 'students' as Section,
      tint: 'blue',
    },
    {
      label: 'Upcoming sittings',
      value: dashboard?.sittings.upcoming ?? 0,
      note: `${dashboard?.sittings.completed ?? 0} completed`,
      icon: CalendarDays,
      target: 'sittings' as Section,
      tint: 'violet',
    },
    {
      label: 'Awaiting review',
      value: dashboard?.results.awaitingReview ?? 0,
      note: `${dashboard?.results.awaitingRelease ?? 0} ready to release`,
      icon: ClipboardList,
      target: 'results' as Section,
      tint: 'amber',
    },
    {
      label: 'Pending invitations',
      value: dashboard?.pendingInvitations ?? 0,
      note: 'Staff and parent access',
      icon: Users,
      target: 'invitations' as Section,
      tint: 'green',
    },
  ];
  return (
    <div className="dashboard-content">
      <div className="stats-grid">
        {stats.map((stat) => (
          <Card className="stat-card" key={stat.label}>
            <CardContent className="stat-content">
              <div className="stat-top">
                <span className={cn('stat-icon', `stat-${stat.tint}`)}>
                  <stat.icon size={18} />
                </span>
                <button
                  className="stat-link"
                  onClick={() => void onOpen(stat.target)}
                  aria-label={`Open ${stat.label}`}
                >
                  <ArrowRight size={16} />
                </button>
              </div>
              <p>{stat.label}</p>
              <div className="stat-value-row">
                <strong>{stat.value}</strong>
                <span>{stat.note}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="dashboard-lower">
        <Card className="recent-card">
          <CardHeader className="section-card-head">
            <div>
              <CardTitle>Recent exams</CardTitle>
              <CardDescription>Your latest exam activity and setup.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => void onOpen('exams')}>
              View all <ArrowRight size={14} />
            </Button>
          </CardHeader>
          <CardContent className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Exam</th>
                  <th>Subject</th>
                  <th>Classes</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {dashboard?.exams.length ? (
                  dashboard.exams.map((exam) => (
                    <tr key={exam.id}>
                      <td>
                        <span className="exam-dot" />
                        {exam.title}
                      </td>
                      <td>{exam.subject || '—'}</td>
                      <td>{exam.classes}</td>
                      <td>
                        <Badge variant="success">In progress</Badge>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="empty-row">
                      No recent exams found. Create an exam to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card className="activity-card">
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>Common tasks for your school.</CardDescription>
          </CardHeader>
          <CardContent className="quick-actions">
            <button onClick={() => void onOpen('students')}>
              <span className="quick-icon quick-blue">
                <GraduationCap size={17} />
              </span>
              <span>
                <strong>Add a student</strong>
                <small>Update the school roster</small>
              </span>
              <ArrowRight size={15} />
            </button>
            <button onClick={() => void onOpen('invitations')}>
              <span className="quick-icon quick-purple">
                <Users size={17} />
              </span>
              <span>
                <strong>Invite a teacher or parent</strong>
                <small>Grant portal access</small>
              </span>
              <ArrowRight size={15} />
            </button>
            <button onClick={() => void onOpen('settings')}>
              <span className="quick-icon quick-orange">
                <Palette size={17} />
              </span>
              <span>
                <strong>Customize your school</strong>
                <small>Logo, name, and colors</small>
              </span>
              <ArrowRight size={15} />
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function DataPanel({
  section,
  title,
  empty,
  rows,
  headers,
  loading,
  search,
  setSearch,
  onRefresh,
  onCreate,
  onResultAction,
  onSittingAction,
  onNotificationRetry,
}: {
  section: Section;
  title: string;
  empty: string;
  rows: unknown[];
  headers: string[];
  loading: boolean;
  search: string;
  setSearch: (value: string) => void;
  onRefresh: () => void;
  onCreate: (target: Section, values: Record<string, string>) => Promise<void>;
  onResultAction: (action: 'review' | 'release', ids: string[]) => Promise<void>;
  onSittingAction: (action: 'open' | 'close' | 'cancel', id: string) => Promise<void>;
  onNotificationRetry: (id: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [actionBusy, setActionBusy] = useState(false);
  const [references, setReferences] = useState<{
    subjects: Array<{ id: string; name: string }>;
    exams: Array<{ id: string; title: string }>;
    classes: Array<{ id: string; name: string }>;
  }>({ subjects: [], exams: [], classes: [] });
  useEffect(() => {
    if (!open || !['exams', 'sittings'].includes(section)) return;
    let active = true;
    const unwrap = (value: unknown) => {
      const data =
        value && typeof value === 'object' && !Array.isArray(value) && 'data' in value
          ? (value as { data: unknown }).data
          : value;
      return Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
    };
    Promise.all([
      request('/questions/subjects').then(unwrap),
      request('/exams').then(unwrap),
      request('/exams/classes').then(unwrap),
    ])
      .then(([subjects, exams, classes]) => {
        if (active)
          setReferences({
            subjects: subjects.map((v) => ({
              id: String(v.id),
              name: String(v.name || v.title || v.id),
            })),
            exams: exams.map((v) => ({
              id: String(v.id),
              title: String(v.title || v.name || v.id),
            })),
            classes: classes.map((v) => ({
              id: String(v.id),
              name: String(v.name || v.title || v.id),
            })),
          });
      })
      .catch(() => {
        if (active) setReferences({ subjects: [], exams: [], classes: [] });
      });
    return () => {
      active = false;
    };
  }, [open, section]);
  const fields: Record<
    string,
    Array<{
      name: string;
      label: string;
      type?: string;
      required?: boolean;
      options?: string[] | Array<{ value: string; label: string }>;
    }>
  > = {
    students: [
      { name: 'admissionNo', label: 'Admission number', required: true },
      { name: 'firstName', label: 'First name', required: true },
      { name: 'lastName', label: 'Last name', required: true },
      { name: 'gender', label: 'Gender', type: 'select', options: ['', 'M', 'F'] },
    ],
    guardians: [
      { name: 'fullName', label: 'Full name', required: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'phoneE164', label: 'Phone in international format' },
      { name: 'relationship', label: 'Relationship' },
    ],
    invitations: [
      { name: 'kind', label: 'Invite type', type: 'select', options: ['staff', 'guardian'] },
      {
        name: 'channel',
        label: 'Delivery channel',
        type: 'select',
        options: ['email', 'sms', 'whatsapp', 'printed', 'manual_link'],
      },
      { name: 'sentTo', label: 'Email or phone', required: true },
    ],
    classes: [
      { name: 'name', label: 'Class name', required: true },
      { name: 'levelName', label: 'Level' },
      {
        name: 'section',
        label: 'School section',
        type: 'select',
        options: ['primary', 'secondary', 'nursery'],
      },
    ],
    levels: [
      { name: 'name', label: 'Level name', required: true },
      {
        name: 'section',
        label: 'School section',
        type: 'select',
        options: ['', 'nursery', 'primary', 'secondary'],
      },
      { name: 'sortOrder', label: 'Display order', type: 'number', required: true },
    ],
    subjects: [
      { name: 'name', label: 'Subject name', required: true },
      { name: 'code', label: 'Subject code' },
      {
        name: 'section',
        label: 'School section',
        type: 'select',
        options: ['both', 'primary', 'secondary'],
      },
    ],
    exams: [
      { name: 'title', label: 'Exam title', required: true },
      {
        name: 'subjectId',
        label: 'Subject',
        type: 'select',
        required: true,
        options: references.subjects.map((v) => ({ value: v.id, label: v.name })),
      },
      { name: 'durationMin', label: 'Duration (minutes)', type: 'number', required: true },
      {
        name: 'kind',
        label: 'Exam type',
        type: 'select',
        options: ['exam', 'test', 'practice', 'quiz'],
      },
    ],
    sittings: [
      {
        name: 'examId',
        label: 'Exam',
        type: 'select',
        required: true,
        options: references.exams.map((v) => ({ value: v.id, label: v.title })),
      },
      {
        name: 'classId',
        label: 'Class',
        type: 'select',
        required: true,
        options: references.classes.map((v) => ({ value: v.id, label: v.name })),
      },
      { name: 'windowStart', label: 'Opens at', type: 'datetime-local', required: true },
      { name: 'windowEnd', label: 'Closes at', type: 'datetime-local', required: true },
      { name: 'extraTimeMin', label: 'Extra time (minutes)', type: 'number' },
    ],
  };
  const createFields = fields[section];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...values };
      if (section === 'sittings') {
        if (payload.windowStart) payload.windowStart = new Date(payload.windowStart).toISOString();
        if (payload.windowEnd) payload.windowEnd = new Date(payload.windowEnd).toISOString();
      }
      await onCreate(section, payload);
      setOpen(false);
      setValues({});
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Card className="data-card">
        <CardHeader className="data-toolbar">
          <div>
            <CardTitle>{title} directory</CardTitle>
            <CardDescription>{rows.length} records in this view</CardDescription>
          </div>
          <div className="toolbar-actions">
            <label className="search-box">
              <Search size={15} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search ${title.toLowerCase()}…`}
              />
            </label>
            <Button variant="outline" size="sm" onClick={onRefresh}>
              Refresh
            </Button>
            {createFields && (
              <Button
                size="sm"
                onClick={() => {
                  setValues({});
                  setError('');
                  setOpen(true);
                }}
              >
                <Plus size={15} /> Add
              </Button>
            )}
          </div>
        </CardHeader>
        {section === 'results' && selected.length > 0 && (
          <div className="bulk-actions">
            <span>{selected.length} selected</span>
            <Button
              size="sm"
              variant="outline"
              disabled={actionBusy}
              onClick={async () => {
                setActionBusy(true);
                try {
                  await onResultAction('review', selected);
                  setSelected([]);
                } finally {
                  setActionBusy(false);
                }
              }}
            >
              Mark reviewed
            </Button>
            <Button
              size="sm"
              disabled={actionBusy}
              onClick={async () => {
                setActionBusy(true);
                try {
                  await onResultAction('release', selected);
                  setSelected([]);
                } finally {
                  setActionBusy(false);
                }
              }}
            >
              Release to parents
            </Button>
          </div>
        )}
        <CardContent className="table-wrap">
          <table>
            <thead>
              <tr>
                {section === 'results' && <th>Select</th>}
                {headers.map((header) => (
                  <th key={header}>{header.replaceAll('_', ' ')}</th>
                ))}
                {['sittings', 'notifications'].includes(section) && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    className="empty-row"
                    colSpan={Math.max(
                      headers.length + (section === 'results' || section === 'sittings' ? 1 : 0),
                      1,
                    )}
                  >
                    Loading {title.toLowerCase()}…
                  </td>
                </tr>
              ) : rows.length ? (
                rows.map((row, index) => {
                  const record =
                    row && typeof row === 'object'
                      ? (row as Record<string, unknown>)
                      : { value: row };
                  const id = String(record.id || index);
                  const status = String(record.status || '');
                  return (
                    <tr key={id}>
                      {section === 'results' && (
                        <td>
                          <input
                            aria-label={`Select result ${id}`}
                            type="checkbox"
                            checked={selected.includes(id)}
                            onChange={(event) =>
                              setSelected(
                                event.target.checked
                                  ? [...selected, id]
                                  : selected.filter((item) => item !== id),
                              )
                            }
                          />
                        </td>
                      )}
                      {headers.map((header) => (
                        <td key={header}>{display(record[header])}</td>
                      ))}
                      {section === 'sittings' && (
                        <td className="row-actions">
                          {status === 'scheduled' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void onSittingAction('open', id)}
                            >
                              Open
                            </Button>
                          )}
                          {status === 'open' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void onSittingAction('close', id)}
                            >
                              Close
                            </Button>
                          )}
                          {['scheduled', 'open'].includes(status) && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void onSittingAction('cancel', id)}
                            >
                              Cancel
                            </Button>
                          )}
                        </td>
                      )}
                      {section === 'notifications' && (
                        <td>
                          {['failed', 'retrying'].includes(status) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void onNotificationRetry(id)}
                            >
                              Retry
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    className="empty-row"
                    colSpan={Math.max(
                      headers.length + (section === 'results' || section === 'sittings' ? 1 : 0),
                      1,
                    )}
                  >
                    {empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      {open && createFields && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <Card
            className="create-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-title"
          >
            <CardHeader>
              <CardTitle id="create-title">Add {title.replace(/s$/, '').toLowerCase()}</CardTitle>
              <CardDescription>Enter the details for this school record.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="create-form" onSubmit={submit}>
                {createFields.map((field) => (
                  <label className="field-label" key={field.name}>
                    {field.label}
                    {field.type === 'select' ? (
                      <select
                        required={field.required}
                        value={values[field.name] ?? ''}
                        onChange={(event) =>
                          setValues({ ...values, [field.name]: event.target.value })
                        }
                      >
                        <option value="">Choose {field.label.toLowerCase()}</option>
                        {field.options?.map((option) => {
                          const item =
                            typeof option === 'string'
                              ? { value: option, label: option || 'Not set' }
                              : option;
                          return (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          );
                        })}
                      </select>
                    ) : (
                      <input
                        type={field.type || 'text'}
                        required={field.required}
                        value={values[field.name] || ''}
                        onChange={(event) =>
                          setValues({ ...values, [field.name]: event.target.value })
                        }
                      />
                    )}
                  </label>
                ))}
                {((section === 'exams' && !references.subjects.length) ||
                  (section === 'sittings' &&
                    (!references.exams.length || !references.classes.length))) && (
                  <p className="field-hint">
                    Add the required subject, exam, or class first, then refresh this form.
                  </p>
                )}
                {error && (
                  <p className="error-box" role="alert">
                    {error}
                  </p>
                )}
                <div className="dialog-actions">
                  <Button variant="outline" type="button" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      saving ||
                      (section === 'exams' && !references.subjects.length) ||
                      (section === 'sittings' &&
                        (!references.exams.length || !references.classes.length))
                    }
                  >
                    {saving ? 'Saving…' : 'Create record'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}

function GradeScalePanel({
  value,
  setValue,
  loading,
  saving,
  onSubmit,
}: {
  value: {
    name?: string;
    bands: Array<{ min: number; max: number; grade: string; remark?: string }>;
  };
  setValue: (value: {
    name?: string;
    bands: Array<{ min: number; max: number; grade: string; remark?: string }>;
  }) => void;
  loading: boolean;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const updateBand = (index: number, key: 'min' | 'max' | 'grade' | 'remark', next: string) =>
    setValue({
      ...value,
      bands: value.bands.map((band, i) =>
        i === index
          ? { ...band, [key]: key === 'min' || key === 'max' ? Number(next) : next }
          : band,
      ),
    });
  return (
    <Card className="data-card">
      <CardHeader>
        <CardTitle>School grading bands</CardTitle>
        <CardDescription>Grade bands must cover 0–100 without gaps or overlaps.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="empty-row">Loading grade scale…</p>
        ) : (
          <form className="create-form" onSubmit={onSubmit}>
            <label className="field-label">
              Scale name
              <input
                value={value.name || ''}
                onChange={(event) => setValue({ ...value, name: event.target.value })}
              />
            </label>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Minimum %</th>
                    <th>Maximum %</th>
                    <th>Grade</th>
                    <th>Remark</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {value.bands.map((band, index) => (
                    <tr key={`${index}-${band.grade}`}>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={band.min}
                          onChange={(event) => updateBand(index, 'min', event.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={band.max}
                          onChange={(event) => updateBand(index, 'max', event.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          value={band.grade}
                          onChange={(event) => updateBand(index, 'grade', event.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          value={band.remark || ''}
                          onChange={(event) => updateBand(index, 'remark', event.target.value)}
                        />
                      </td>
                      <td>
                        <Button
                          variant="ghost"
                          size="sm"
                          type="button"
                          aria-label={`Remove ${band.grade} band`}
                          onClick={() =>
                            setValue({ ...value, bands: value.bands.filter((_, i) => i !== index) })
                          }
                        >
                          <X size={15} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="dialog-actions">
              <Button
                variant="outline"
                type="button"
                onClick={() =>
                  setValue({
                    ...value,
                    bands: [...value.bands, { min: 0, max: 0, grade: '', remark: '' }],
                  })
                }
              >
                <Plus size={14} /> Add band
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save grade scale'}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function ImportsPanel({
  rows,
  loading,
  onRefresh,
  onUpload,
  onAction,
}: {
  rows: unknown[];
  loading: boolean;
  onRefresh: () => void;
  onUpload: (kind: string, file: File) => Promise<void>;
  onAction: (id: string, action: 'confirm' | 'cancel') => Promise<void>;
}) {
  const [kind, setKind] = useState('students');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      await onUpload(kind, file);
      setFile(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="settings-layout">
      <Card className="settings-card">
        <CardHeader>
          <CardTitle>Start an import</CardTitle>
          <CardDescription>
            CSV and XLSX are supported for school records; question imports also accept DOCX.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="create-form" onSubmit={submit}>
            <label className="field-label">
              Import type
              <select value={kind} onChange={(event) => setKind(event.target.value)}>
                {['students', 'guardians', 'teachers', 'questions'].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              File
              <input
                type="file"
                accept={kind === 'questions' ? '.csv,.xlsx,.docx' : '.csv,.xlsx'}
                onChange={(event) => setFile(event.target.files?.[0] || null)}
                required
              />
            </label>
            {error && (
              <p className="error-box" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy || !file}>
              {busy ? 'Uploading…' : 'Upload and validate'}
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card className="data-card">
        <CardHeader className="data-toolbar">
          <div>
            <CardTitle>Import jobs</CardTitle>
            <CardDescription>Review validation counts before committing rows.</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={onRefresh}>
            Refresh
          </Button>
        </CardHeader>
        <CardContent className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>File</th>
                <th>Status</th>
                <th>Rows</th>
                <th>Successful</th>
                <th>Failed</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="empty-row" colSpan={8}>
                    Loading import jobs…
                  </td>
                </tr>
              ) : rows.length ? (
                rows.map((raw, index) => {
                  const row = raw as Record<string, unknown>;
                  const id = String(row.id || index);
                  const status = String(row.status || '');
                  return (
                    <tr key={id}>
                      <td>{display(row.kind)}</td>
                      <td>{display(row.source_file)}</td>
                      <td>
                        <Badge
                          variant={
                            status === 'completed'
                              ? 'success'
                              : status === 'failed'
                                ? 'warning'
                                : 'secondary'
                          }
                        >
                          {status}
                        </Badge>
                      </td>
                      <td>{display(row.total_rows)}</td>
                      <td>{display(row.succeeded_rows)}</td>
                      <td>{display(row.failed_rows)}</td>
                      <td>{display(row.created_at)}</td>
                      <td className="row-actions">
                        {status === 'parsed' && (
                          <Button size="sm" onClick={() => void onAction(id, 'confirm')}>
                            Commit valid rows
                          </Button>
                        )}
                        {['queued', 'parsing', 'parsed'].includes(status) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void onAction(id, 'cancel')}
                          >
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td className="empty-row" colSpan={8}>
                    No import jobs yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function SettingsPanel({
  branding,
  setBranding,
  saving,
  onSubmit,
  notice,
  schoolDomain,
  setSchoolDomain,
  domainSaving,
  onSaveDomain,
}: {
  branding: Branding;
  setBranding: (value: Branding) => void;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  notice: string;
  schoolDomain: { subdomain: string; enabled: boolean };
  setSchoolDomain: (value: { subdomain: string; enabled: boolean }) => void;
  domainSaving: boolean;
  onSaveDomain: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const update = (key: keyof Branding, value: string) =>
    setBranding({ ...branding, [key]: value || null });
  return (
    <div className="settings-layout">
      <Card className="settings-card">
        <CardHeader>
          <div className="settings-head-icon">
            <Palette size={18} />
          </div>
          <CardTitle>School identity</CardTitle>
          <CardDescription>
            These details are used across the student and family experience.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="settings-form" onSubmit={onSubmit}>
            <label className="field-label">
              School display name
              <input
                value={branding.school_name || ''}
                onChange={(event) => update('school_name', event.target.value)}
                placeholder="Your school name"
                maxLength={120}
              />
            </label>
            <label className="field-label">
              School logo URL
              <input
                type="url"
                value={branding.logo_url || ''}
                onChange={(event) => update('logo_url', event.target.value)}
                placeholder="Paste the public logo address"
              />
            </label>
            <p className="field-hint">
              Use a public HTTPS image URL. File upload can be added when school asset storage is
              connected.
            </p>
            <div className="color-grid">
              <label className="field-label">
                Primary color
                <span className="color-picker">
                  <input
                    type="color"
                    value={branding.primary_color}
                    onChange={(event) => update('primary_color', event.target.value)}
                  />
                  <code>{branding.primary_color}</code>
                </span>
              </label>
              <label className="field-label">
                Secondary color
                <span className="color-picker">
                  <input
                    type="color"
                    value={branding.secondary_color}
                    onChange={(event) => update('secondary_color', event.target.value)}
                  />
                  <code>{branding.secondary_color}</code>
                </span>
              </label>
            </div>
            <div className="settings-actions">
              <Button disabled={saving} type="submit">
                {saving ? (
                  'Saving…'
                ) : (
                  <>
                    <Check size={15} /> Save changes
                  </>
                )}
              </Button>
              {notice && <span className="inline-success">Saved</span>}
            </div>
          </form>
        </CardContent>
      </Card>
      <Card className="preview-card">
        <CardHeader>
          <CardTitle>Live preview</CardTitle>
          <CardDescription>See how your school identity appears to users.</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className="brand-preview"
            style={
              {
                '--preview-primary': branding.primary_color,
                '--preview-secondary': branding.secondary_color,
              } as React.CSSProperties
            }
          >
            <div className="preview-top">
              <div className="preview-logo">
                {branding.logo_url ? (
                  <img src={branding.logo_url} alt="School logo preview" />
                ) : (
                  <GraduationCap size={20} />
                )}
              </div>
              <strong>{branding.school_name || 'Your school'}</strong>
              <span className="preview-menu">•••</span>
            </div>
            <div className="preview-main">
              <Badge>FAMILY PORTAL</Badge>
              <h2>Welcome back</h2>
              <p>Check your child’s latest progress and school updates.</p>
              <button>
                View results <ArrowRight size={14} />
              </button>
            </div>
            <div className="preview-bottom">
              <span>School home</span>
              <strong>● ● ●</strong>
            </div>
          </div>
          <form className="domain-form" onSubmit={onSaveDomain}>
            <label className="field-label">
              School subdomain
              <input
                value={schoolDomain.subdomain}
                onChange={(event) =>
                  setSchoolDomain({
                    ...schoolDomain,
                    subdomain: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                  })
                }
                placeholder="your-school"
                maxLength={40}
                disabled={!schoolDomain.enabled}
              />
              <span className="field-hint">
                {schoolDomain.subdomain || 'your-school'}.{APP_BASE_DOMAIN}
              </span>
            </label>
            <label className="toggle-line">
              <input
                type="checkbox"
                checked={schoolDomain.enabled}
                onChange={(event) =>
                  setSchoolDomain({ ...schoolDomain, enabled: event.target.checked })
                }
              />{' '}
              Enable school subdomain
            </label>
            <Button
              disabled={domainSaving || (schoolDomain.enabled && schoolDomain.subdomain.length < 3)}
              size="sm"
              type="submit"
            >
              {domainSaving ? 'Saving…' : 'Save domain'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
