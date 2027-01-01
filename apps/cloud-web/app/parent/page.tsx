'use client';

import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpenCheck,
  GraduationCap,
  LogOut,
  Menu,
  UserRound,
  X,
} from 'lucide-react';
import { api, list } from '@/lib/api';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type User = { id: string; role: string; full_name: string; school?: { name: string } };
type Child = {
  studentId: string;
  fullName: string;
  className: string | null;
  resultsVisible: boolean;
  latestResultAt: string | null;
};
type Result = {
  resultId: string;
  examTitle: string;
  subject: string | null;
  date: string;
  score: number;
  maxScore: number;
  percent: number;
  grade: string | null;
  classAveragePercent: number;
  updated: boolean;
  status: string;
};
type Profile = {
  guardianId: string;
  fullName: string;
  email: string | null;
  phoneE164: string | null;
  notificationPrefs: { email?: boolean; sms?: boolean; whatsapp?: boolean; inApp?: boolean };
};
type Notice = {
  id: string;
  template?: string;
  payload?: Record<string, unknown> | null;
  status?: string;
  createdAt?: string;
  readAt?: string | null;
};
type Trends = {
  overall: { averagePercent: number; latestPercent: number | null; direction: string };
  subjects: Array<{
    subjectName: string | null;
    latestPercent: number;
    averagePercent: number;
    direction: string;
    points: Array<{ examId: string; date: string; percent: number }>;
  }>;
};

export default function ParentPortal() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [credentials, setCredentials] = useState({ identifier: '', password: '' });
  const [children, setChildren] = useState<Child[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [section, setSection] = useState<
    'overview' | 'results' | 'progress' | 'notifications' | 'account'
  >('overview');
  const [results, setResults] = useState<Result[]>([]);
  const [trends, setTrends] = useState<Trends | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const selected = children.find((child) => child.studentId === selectedId) || null;

  useEffect(() => {
    let active = true;
    api<{ user: User }>('/auth/me')
      .then(async ({ user: current }) => {
        if (current.role !== 'parent') throw new Error('This portal is for Parent accounts.');
        if (!active) return;
        setUser(current);
        const [childRows, parentProfile, notifications] = await Promise.all([
          api<unknown>('/parent/children'),
          api<Profile>('/parent/me'),
          api<unknown>('/parent/notifications'),
        ]);
        if (!active) return;
        const rows = list<Child>(childRows);
        setChildren(rows);
        setSelectedId(rows[0]?.studentId || '');
        setProfile(parentProfile);
        setNotices(list<Notice>(notifications));
      })
      .catch((caught: Error) => {
        if (active && !caught.message.includes('(401)')) setAuthError(caught.message);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedId || !selected?.resultsVisible) {
      setResults([]);
      setTrends(null);
      return;
    }
    Promise.all([
      api<unknown>(`/parent/children/${selectedId}/results`),
      api<Trends>(`/parent/children/${selectedId}/trends`),
    ])
      .then(([resultRows, history]) => {
        if (active) {
          setResults(list<Result>(resultRows));
          setTrends(history);
        }
      })
      .catch((caught: Error) => {
        if (active) setError(caught.message);
      });
    return () => {
      active = false;
    };
  }, [selectedId, selected?.resultsVisible]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const response = await api<{ user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });
      if (response.user.role !== 'parent') throw new Error('This sign-in is not a Parent account.');
      window.location.reload();
    } catch (caught) {
      setAuthError((caught as Error).message);
      setAuthLoading(false);
    }
  }
  async function signOut() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* expired session */
    }
    setUser(null);
  }
  async function markRead(id: string) {
    try {
      await api(`/parent/notifications/${id}/read`, { method: 'POST', body: '{}' });
      setNotices((rows) =>
        rows.map((row) => (row.id === id ? { ...row, readAt: new Date().toISOString() } : row)),
      );
    } catch (caught) {
      setError((caught as Error).message);
    }
  }
  async function savePreferences() {
    if (!profile) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await api<Profile>('/parent/me', {
        method: 'PATCH',
        body: JSON.stringify({ notification_prefs: profile.notificationPrefs }),
      });
      setProfile(saved);
      setNotice('Notification preferences saved.');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (authLoading)
    return (
      <div
        role="status"
        aria-live="polite"
        className="grid min-h-screen place-items-center text-sm text-muted-foreground"
      >
        Loading family workspace…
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
            <Badge>PARENT WORKSPACE</Badge>
            <h1>Your family, connected to learning.</h1>
            <p>Follow released results, progress, and school updates for your children.</p>
          </div>
        </section>
        <section className="login-panel">
          <Card className="login-card">
            <CardHeader>
              <CardTitle className="text-2xl">Welcome back</CardTitle>
              <CardDescription>Sign in to your parent account.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={(event) => void signIn(event)}>
                <label className="field-label">
                  Email or phone
                  <input
                    autoComplete="username"
                    required
                    value={credentials.identifier}
                    onChange={(event) =>
                      setCredentials({ ...credentials, identifier: event.target.value })
                    }
                  />
                </label>
                <label className="field-label">
                  Password
                  <input
                    type="password"
                    autoComplete="current-password"
                    required
                    value={credentials.password}
                    onChange={(event) =>
                      setCredentials({ ...credentials, password: event.target.value })
                    }
                  />
                </label>
                {authError && (
                  <p className="error-box" role="alert">
                    {authError}
                  </p>
                )}
                <Button disabled={authLoading} className="w-full">
                  Sign in <ArrowRight size={16} />
                </Button>
              </form>
            </CardContent>
          </Card>
          <p className="login-help">Need help accessing your account? Contact your school.</p>
        </section>
      </main>
    );

  const sections = [
    { id: 'overview', label: 'Overview', icon: BookOpenCheck },
    { id: 'results', label: 'Results', icon: BookOpenCheck },
    { id: 'progress', label: 'Progress', icon: ArrowRight },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'account', label: 'Account', icon: UserRound },
  ] as const;
  const currentTitle = sections.find((item) => item.id === section)?.label || 'Overview';
  const initials = user.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <div className="admin-shell">
        <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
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
              <AvatarFallback>
                {(user.school?.name || 'Family').slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p>{user.school?.name || 'Family workspace'}</p>
              <span>Parent portal</span>
            </div>
          </div>
          <nav id="portal-navigation" className="nav-groups" aria-label="Parent portal">
            {sections.map((item) => (
              <button
                key={item.id}
                aria-current={section === item.id ? 'page' : undefined}
                className={`nav-item ${section === item.id ? 'nav-item-active' : ''}`}
                onClick={() => {
                  setSection(item.id);
                  setError('');
                  setNotice('');
                  setMobileNav(false);
                }}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
                {item.id === 'notifications' && notices.some((row) => !row.readAt) && (
                  <Badge className="ml-auto">{notices.filter((row) => !row.readAt).length}</Badge>
                )}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <button className="profile-row" onClick={() => void signOut()}>
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <span className="profile-copy">
                <strong>{user.full_name}</strong>
                <small>Parent · Sign out</small>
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
                Parent workspace <span>/</span> <strong>{currentTitle}</strong>
              </span>
            </div>
            <div className="topbar-actions">
              <span className="sync-label">
                {selected ? `Viewing ${selected.fullName}` : 'Family account'}
              </span>
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            </div>
          </header>
          <main id="main-content" tabIndex={-1} className="content-area">
            <div className="page-title-row">
              <div>
                <p className="page-kicker">FAMILY ACCOUNT</p>
                <h1>{currentTitle}</h1>
                <p className="page-subtitle">
                  Private school updates and released results for your linked children.
                </p>
              </div>
              {children.length > 0 && (
                <label className="field-label min-w-56">
                  Child
                  <select
                    value={selectedId}
                    onChange={(event) => setSelectedId(event.target.value)}
                  >
                    {children.map((child) => (
                      <option key={child.studentId} value={child.studentId}>
                        {child.fullName}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {error && (
              <p className="error-box" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>
            )}
            {section === 'overview' && (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card>
                    <CardHeader>
                      <CardDescription>Linked children</CardDescription>
                      <CardTitle className="text-3xl">{children.length}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardDescription>Latest released score</CardDescription>
                      <CardTitle className="text-3xl">
                        {results[0] ? `${Math.round(results[0].percent)}%` : '—'}
                      </CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardDescription>Unread notices</CardDescription>
                      <CardTitle className="text-3xl">
                        {notices.filter((item) => !item.readAt).length}
                      </CardTitle>
                    </CardHeader>
                  </Card>
                </div>
                {selected ? (
                  <Card>
                    <CardHeader>
                      <CardTitle>{selected.fullName}</CardTitle>
                      <CardDescription>
                        {selected.className || 'Class not available'} · latest activity{' '}
                        {selected.latestResultAt
                          ? new Date(selected.latestResultAt).toLocaleDateString('en-GB')
                          : 'No released results yet'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {selected.resultsVisible ? (
                        <ResultList rows={results.slice(0, 5)} />
                      ) : (
                        <p className="text-sm text-slate-500">
                          Results are not shared for this child. Contact the school if you think
                          this is incorrect.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="py-8 text-sm text-slate-500">
                      No children are linked to this account yet.
                    </CardContent>
                  </Card>
                )}
              </>
            )}
            {section === 'results' && (
              <Card>
                <CardHeader>
                  <CardTitle>{selected?.fullName || 'Released results'}</CardTitle>
                  <CardDescription>
                    Only results released by the school appear here.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {selected?.resultsVisible ? (
                    <ResultList rows={results} />
                  ) : (
                    <p className="text-sm text-slate-500">
                      Results are not available for the selected child.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
            {section === 'progress' && (
              <Card>
                <CardHeader>
                  <CardTitle>Learning progress</CardTitle>
                  <CardDescription>
                    Performance history by subject, based on released results.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {trends ? (
                    <>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Metric
                          label="Overall average"
                          value={`${Math.round(trends.overall.averagePercent)}%`}
                        />
                        <Metric
                          label="Latest result"
                          value={
                            trends.overall.latestPercent === null
                              ? '—'
                              : `${Math.round(trends.overall.latestPercent)}%`
                          }
                        />
                        <Metric label="Direction" value={trends.overall.direction} />
                      </div>
                      {trends.subjects.map((item) => (
                        <div key={item.subjectName || 'subject'} className="border-t pt-4">
                          <div className="flex justify-between">
                            <strong>{item.subjectName || 'Subject'}</strong>
                            <Badge variant="secondary">{item.direction}</Badge>
                          </div>
                          <p className="mt-1 text-sm text-slate-600">
                            Latest {Math.round(item.latestPercent)}% · Average{' '}
                            {Math.round(item.averagePercent)}%
                          </p>
                          <div className="mt-3 flex h-12 items-end gap-1">
                            {item.points.map((point) => (
                              <span
                                key={`${point.examId}-${point.date}`}
                                title={`${Math.round(point.percent)}%`}
                                className="min-w-1 flex-1 rounded-t bg-blue-500"
                                style={{ height: `${Math.max(8, Math.min(100, point.percent))}%` }}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No released results are available to show progress.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
            {section === 'notifications' && (
              <Card>
                <CardHeader>
                  <CardTitle>School notices</CardTitle>
                  <CardDescription>Messages sent to this parent account.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {notices.length ? (
                    notices.map((item) => (
                      <article
                        key={item.id}
                        className="flex items-start justify-between gap-4 rounded-lg border p-4"
                      >
                        <div>
                          <p className="font-medium">{noticeTitle(item.template)}</p>
                          <p className="mt-1 text-sm text-slate-600">{noticeMessage(item)}</p>
                          <p className="mt-2 text-xs text-slate-400">
                            {item.createdAt ? new Date(item.createdAt).toLocaleString('en-GB') : ''}
                          </p>
                        </div>
                        {!item.readAt && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void markRead(item.id)}
                          >
                            Mark read
                          </Button>
                        )}
                      </article>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">No notices yet.</p>
                  )}
                </CardContent>
              </Card>
            )}
            {section === 'account' && profile && (
              <Card>
                <CardHeader>
                  <CardTitle>Account and notifications</CardTitle>
                  <CardDescription>Manage the channels used for parent updates.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Metric label="Name" value={profile.fullName} />
                    <Metric
                      label="Email"
                      value={profile.email || 'Add an email through the school'}
                    />
                    <Metric label="Phone" value={profile.phoneE164 || '—'} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(['inApp', 'email', 'sms', 'whatsapp'] as const).map((key) => (
                      <label
                        key={key}
                        className="flex items-center gap-3 rounded-lg border p-3 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(profile.notificationPrefs[key])}
                          onChange={(event) =>
                            setProfile({
                              ...profile,
                              notificationPrefs: {
                                ...profile.notificationPrefs,
                                [key]: event.target.checked,
                              },
                            })
                          }
                        />
                        {key === 'inApp'
                          ? 'In-app notices'
                          : `${key[0]?.toUpperCase()}${key.slice(1)} updates`}
                      </label>
                    ))}
                  </div>
                  <Button disabled={busy} onClick={() => void savePreferences()}>
                    {busy ? 'Saving…' : 'Save preferences'}
                  </Button>
                </CardContent>
              </Card>
            )}
          </main>
        </div>
      </div>
    </>
  );
}

function ResultList({ rows }: { rows: Result[] }) {
  return rows.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Exam</th>
            <th>Subject</th>
            <th>Date</th>
            <th>Score</th>
            <th>Grade</th>
            <th>Class avg.</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.resultId}>
              <td>{row.examTitle}</td>
              <td>{row.subject || '—'}</td>
              <td>{new Date(row.date).toLocaleDateString('en-GB')}</td>
              <td>
                <strong>
                  {row.score}/{row.maxScore}
                </strong>
                <span className="ml-2 text-xs text-slate-500">{Math.round(row.percent)}%</span>
              </td>
              <td>{row.grade || '—'}</td>
              <td>{Math.round(row.classAveragePercent)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="text-sm text-slate-500">No released results yet.</p>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}
function noticeTitle(template?: string) {
  return template === 'results_released'
    ? 'Results released'
    : template
      ? template.replaceAll('_', ' ')
      : 'School update';
}
function noticeMessage(item: Notice) {
  const message = item.payload?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (item.template === 'results_released')
    return 'A result is now available in your child’s results section.';
  return 'You have a new school notification.';
}
