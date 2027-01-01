'use client';

import { FormEvent, useEffect, useState } from 'react';
import {
  Building2,
  Boxes,
  Download,
  GraduationCap,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api, list } from '@/lib/api';
import { SecuritySetup } from '@/components/security-setup';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { NumberTicker } from '@/components/ui/number-ticker';

type User = { id: string; role: string; full_name: string; totp_enabled: boolean };
type School = {
  id: string;
  code: string;
  name: string;
  status: string;
  state: string | null;
  plan: string | null;
  contact_email: string | null;
  hosting_mode: 'vendor_hosted_isolated' | 'school_managed' | 'legacy_shared';
  hosting_setup_status: string;
  data_plane_endpoint: string | null;
  student_cap: number | null;
  students: number;
  licence_expires_on: string | null;
};
type Device = {
  id: string;
  school_id: string;
  school_name: string | null;
  school_code: string | null;
  name: string;
  status: string;
  last_seen_at: string | null;
  last_backup_at: string | null;
  software_version: string | null;
  disk_free_mb: number | null;
  health_flags: Array<{ code: string; message: string; severity: string }>;
};
type Release = {
  id: string;
  version: string;
  channel: string;
  download_url: string;
  sha256: string;
  min_supported: string | null;
  notes: string | null;
  published_at: string;
};

export default function PlatformOwnerPortal() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [credentials, setCredentials] = useState({ identifier: '', password: '', totp: '' });
  const [section, setSection] = useState<'schools' | 'devices' | 'releases'>('schools');
  const [mobileNav, setMobileNav] = useState(false);
  const [schools, setSchools] = useState<School[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createdInvite, setCreatedInvite] = useState<{
    token: string;
    email: string;
    expires_at: string;
  } | null>(null);
  const [schoolForm, setSchoolForm] = useState({
    name: '',
    code: '',
    state: '',
    contact_email: '',
    timezone: 'Africa/Lagos',
    hosting_mode: 'vendor_hosted_isolated' as 'vendor_hosted_isolated' | 'school_managed',
    plan: 'standard',
    student_cap: '500',
    licence_expires_on: '',
  });
  const [inviteForm, setInviteForm] = useState({ schoolId: '', full_name: '', email: '' });
  const [endpointForm, setEndpointForm] = useState({ schoolId: '', endpoint: '' });
  const [endpointChallenge, setEndpointChallenge] = useState<{
    token: string;
    expires_at: string;
    callback_path: string;
  } | null>(null);
  const [releaseForm, setReleaseForm] = useState({
    version: '',
    channel: 'stable',
    download_url: '',
    sha256: '',
    min_supported: '',
    notes: '',
  });

  useEffect(() => {
    let active = true;
    api<{ user: User }>('/auth/me')
      .then(async ({ user: current }) => {
        if (current.role !== 'platform_owner')
          throw new Error('This portal is for Platform Owner accounts.');
        if (!active) return;
        setUser(current);
        if (current.totp_enabled) await loadAll();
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

  async function loadAll() {
    setBusy(true);
    setError('');
    try {
      const [schoolRows, deviceRows, releaseRows] = await Promise.all([
        api<unknown>('/platform/schools'),
        api<unknown>('/platform/devices'),
        api<unknown>('/platform/releases'),
      ]);
      setSchools(list<School>(schoolRows));
      setDevices(list<Device>(deviceRows));
      setReleases(list<Release>(releaseRows));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const response = await api<{ user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });
      if (response.user.role !== 'platform_owner')
        throw new Error('This sign-in is not a Platform Owner account.');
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
  async function createSchool(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    setCreatedInvite(null);
    try {
      await api('/platform/schools', {
        method: 'POST',
        body: JSON.stringify({
          ...schoolForm,
          student_cap: Number(schoolForm.student_cap),
          contact_email: schoolForm.contact_email || null,
          state: schoolForm.state || null,
          licence_expires_on: schoolForm.licence_expires_on || null,
        }),
      });
      setSchoolForm({
        name: '',
        code: '',
        state: '',
        contact_email: '',
        timezone: 'Africa/Lagos',
        hosting_mode: 'vendor_hosted_isolated',
        plan: 'standard',
        student_cap: '500',
        licence_expires_on: '',
      });
      await loadAll();
      setNotice(
        'School created with its default grade scale. Invite its first School Admin to complete onboarding.',
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function inviteAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<{ token: string; email: string; expires_at: string }>(
        `/platform/schools/${inviteForm.schoolId}/admins`,
        {
          method: 'POST',
          body: JSON.stringify({ full_name: inviteForm.full_name, email: inviteForm.email }),
        },
      );
      setCreatedInvite(result);
      setInviteForm({ schoolId: inviteForm.schoolId, full_name: '', email: '' });
      setNotice('Invitation created. Share the claim link securely; it is shown only once.');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function registerSchoolEndpoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEndpointChallenge(null);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api(`/platform/schools/${endpointForm.schoolId}/data-plane/endpoint`, {
        method: 'POST',
        body: JSON.stringify({ endpoint: endpointForm.endpoint.trim() }),
      });
      setEndpointForm({ ...endpointForm, endpoint: '' });
      await loadAll();
      setNotice(
        'API address saved. It is not active until endpoint ownership and compatibility checks pass.',
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function issueEndpointChallenge() {
    if (!endpointForm.schoolId) return;
    setBusy(true);
    setError('');
    setNotice('');
    setEndpointChallenge(null);
    try {
      const result = await api<{
        token: string;
        expires_at: string;
        callback_path: string;
      }>(`/platform/schools/${endpointForm.schoolId}/data-plane/challenge`, { method: 'POST' });
      setEndpointChallenge(result);
      setNotice(
        'Copy this one-time token into the school API configuration now. It will not be shown again.',
      );
      await loadAll();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function revokeDevice(id: string) {
    if (
      !window.confirm(
        'Revoke this school server? It will no longer be able to sync with the cloud.',
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await api(`/platform/devices/${id}/revoke`, { method: 'POST', body: '{}' });
      await loadAll();
      setNotice('School server revoked.');
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function publishRelease(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api('/platform/releases', {
        method: 'POST',
        body: JSON.stringify({
          ...releaseForm,
          min_supported: releaseForm.min_supported || null,
          notes: releaseForm.notes || null,
        }),
      });
      setReleaseForm({
        version: '',
        channel: 'stable',
        download_url: '',
        sha256: '',
        min_supported: '',
        notes: '',
      });
      await loadAll();
      setNotice('Release published.');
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
        Loading platform workspace…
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
            <Badge>PLATFORM OPERATIONS</Badge>
            <h1>Keep every school moving forward.</h1>
            <p>Manage school tenants, connected servers, and product releases from one place.</p>
          </div>
          <div className="login-story-foot">
            <ShieldCheck size={17} /> Platform access is protected with two-step verification.
          </div>
        </section>
        <section className="login-panel">
          <Card className="login-card">
            <CardHeader>
              <CardTitle className="text-2xl">Platform sign in</CardTitle>
              <CardDescription>Use your Platform Owner account to continue.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={(event) => void signIn(event)}>
                <label className="field-label">
                  Email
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
                <label className="field-label">
                  Authenticator or recovery code
                  <input
                    autoComplete="one-time-code"
                    value={credentials.totp}
                    onChange={(event) =>
                      setCredentials({ ...credentials, totp: event.target.value })
                    }
                  />
                </label>
                {authError && (
                  <p className="error-box" role="alert">
                    {authError}
                  </p>
                )}
                <Button className="w-full" disabled={authLoading}>
                  Sign in
                </Button>
              </form>
            </CardContent>
          </Card>
          <p className="login-help">Platform Owner access is for authorised operations staff.</p>
        </section>
      </main>
    );
  if (!user.totp_enabled) return <SecuritySetup name={user.full_name} />;

  const inviteLink = createdInvite
    ? `${typeof window === 'undefined' ? '' : window.location.origin}/claim-invitation?token=${encodeURIComponent(createdInvite.token)}`
    : '';
  const nav = [
    { id: 'schools', label: 'Schools', icon: Building2 },
    { id: 'devices', label: 'School servers', icon: Boxes },
    { id: 'releases', label: 'Releases', icon: Download },
  ] as const;
  const currentTitle = nav.find((item) => item.id === section)?.label || 'Schools';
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
              <ShieldCheck size={21} />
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
              <AvatarFallback>CB</AvatarFallback>
            </Avatar>
            <div>
              <p>CBT School</p>
              <span>Platform operations</span>
            </div>
          </div>
          <nav id="portal-navigation" className="nav-groups" aria-label="Platform Owner">
            {nav.map((item) => (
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
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <button className="nav-item" onClick={() => void loadAll()} disabled={busy}>
              <RefreshCw size={16} />
              <span>Refresh data</span>
            </button>
            <button className="profile-row" onClick={() => void signOut()}>
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <span className="profile-copy">
                <strong>{user.full_name}</strong>
                <small>Platform Owner · Sign out</small>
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
                Platform operations <span>/</span> <strong>{currentTitle}</strong>
              </span>
            </div>
            <div className="topbar-actions">
              <span className="sync-label">Cross-school administration</span>
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            </div>
          </header>
          <main id="main-content" tabIndex={-1} className="content-area">
            <div className="page-title-row">
              <div>
                <p className="page-kicker">PLATFORM OWNER</p>
                <h1>{currentTitle}</h1>
                <p className="page-subtitle">Cross-school operations and onboarding.</p>
              </div>
            </div>
            {error && (
              <p className="error-box page-error" role="alert">
                {error}
              </p>
            )}
            {notice && <p className="success-box">{notice}</p>}
            {section === 'schools' && (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Metric
                    label="Schools"
                    value={busy && schools.length === 0 ? '—' : String(schools.length)}
                  />
                  <Metric
                    label="Active lab servers"
                    value={
                      busy && devices.length === 0
                        ? '—'
                        : String(devices.filter((item) => item.status === 'active').length)
                    }
                  />
                  <Metric
                    label="Latest stable release"
                    value={releases.find((item) => item.channel === 'stable')?.version || '—'}
                  />
                </div>
                <Card>
                  <CardHeader>
                    <CardTitle>Create a school</CardTitle>
                    <CardDescription>
                      Creates the tenant and default grade scale. Then invite its first School
                      Admin.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form
                      className="grid gap-3 md:grid-cols-2"
                      onSubmit={(event) => void createSchool(event)}
                    >
                      <Field label="School name">
                        <input
                          required
                          maxLength={200}
                          value={schoolForm.name}
                          onChange={(event) =>
                            setSchoolForm({ ...schoolForm, name: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="School code (3–6 letters/numbers)">
                        <input
                          required
                          minLength={3}
                          maxLength={6}
                          value={schoolForm.code}
                          onChange={(event) =>
                            setSchoolForm({
                              ...schoolForm,
                              code: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                            })
                          }
                        />
                      </Field>
                      <Field label="State">
                        <input
                          value={schoolForm.state}
                          onChange={(event) =>
                            setSchoolForm({ ...schoolForm, state: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Contact email">
                        <input
                          type="email"
                          value={schoolForm.contact_email}
                          onChange={(event) =>
                            setSchoolForm({ ...schoolForm, contact_email: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Plan">
                        <input
                          value={schoolForm.plan}
                          onChange={(event) =>
                            setSchoolForm({ ...schoolForm, plan: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Cloud data hosting agreement">
                        <select
                          className="h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                          value={schoolForm.hosting_mode}
                          onChange={(event) =>
                            setSchoolForm({
                              ...schoolForm,
                              hosting_mode: event.target.value as
                                'vendor_hosted_isolated' | 'school_managed',
                            })
                          }
                        >
                          <option value="vendor_hosted_isolated">Vendor-hosted isolated</option>
                          <option value="school_managed">School-managed infrastructure</option>
                        </select>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          Records the agreement only. Provisioning is a separate step; no database
                          URL or credential is collected here.
                        </p>
                      </Field>
                      <Field label="Student cap">
                        <input
                          type="number"
                          min="1"
                          value={schoolForm.student_cap}
                          onChange={(event) =>
                            setSchoolForm({ ...schoolForm, student_cap: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Licence expires">
                        <input
                          type="date"
                          value={schoolForm.licence_expires_on}
                          onChange={(event) =>
                            setSchoolForm({ ...schoolForm, licence_expires_on: event.target.value })
                          }
                        />
                      </Field>
                      <div className="flex items-end">
                        <Button disabled={busy} type="submit">
                          <Plus size={15} />
                          Create school
                        </Button>
                      </div>
                    </form>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Button
                        disabled={busy || !endpointForm.schoolId}
                        type="button"
                        variant="outline"
                        onClick={() => void issueEndpointChallenge()}
                      >
                        Issue one-time verification token
                      </Button>
                      <p className="text-xs leading-5 text-slate-500">
                        The school API operator runs the documented claim command with this token.
                        Expires in 15 minutes.
                      </p>
                    </div>
                    {endpointChallenge && (
                      <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                        <p className="mb-1 text-xs font-semibold text-amber-950">
                          Copy once and share through your agreed secure channel
                        </p>
                        <code className="block break-all text-xs text-amber-900">
                          {endpointChallenge.token}
                        </code>
                        <p className="mt-1 text-xs text-amber-800">
                          Callback: {endpointChallenge.callback_path} · expires{' '}
                          {new Date(endpointChallenge.expires_at).toLocaleString()}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>School directory</CardTitle>
                    <CardDescription>{schools.length} tenants</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      headers={[
                        'School',
                        'Code',
                        'Status',
                        'Hosting',
                        'Plan',
                        'Students',
                        'Licence',
                      ]}
                      rows={schools.map((item) => [
                        item.name,
                        item.code,
                        item.status,
                        item.hosting_mode === 'vendor_hosted_isolated'
                          ? 'Vendor-hosted · setup required'
                          : item.hosting_mode === 'school_managed'
                            ? item.hosting_setup_status === 'ready'
                              ? 'School-managed · claim verified'
                              : item.hosting_setup_status === 'challenge_issued'
                                ? 'School-managed · challenge issued'
                                : item.hosting_setup_status === 'endpoint_verification_required'
                                  ? 'School-managed · verification needed'
                                  : 'School-managed · endpoint pending'
                            : 'Legacy shared cloud',
                        item.plan || '—',
                        `${item.students}${item.student_cap ? ` / ${item.student_cap}` : ''}`,
                        item.licence_expires_on || '—',
                      ])}
                      empty="No schools have been created."
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Invite first School Admin</CardTitle>
                    <CardDescription>
                      Creates a 7-day single-use link. Email delivery is not connected yet.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form
                      className="grid gap-3 md:grid-cols-3"
                      onSubmit={(event) => void inviteAdmin(event)}
                    >
                      <Field label="School">
                        <select
                          required
                          value={inviteForm.schoolId}
                          onChange={(event) =>
                            setInviteForm({ ...inviteForm, schoolId: event.target.value })
                          }
                        >
                          <option value="">Choose a school</option>
                          {schools.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} ({item.code})
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Admin full name">
                        <input
                          required
                          minLength={2}
                          value={inviteForm.full_name}
                          onChange={(event) =>
                            setInviteForm({ ...inviteForm, full_name: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Admin email">
                        <input
                          required
                          type="email"
                          value={inviteForm.email}
                          onChange={(event) =>
                            setInviteForm({ ...inviteForm, email: event.target.value })
                          }
                        />
                      </Field>
                      <div className="md:col-span-3">
                        <Button disabled={busy || !schools.length} type="submit">
                          Create invitation
                        </Button>
                      </div>
                    </form>
                    {createdInvite && (
                      <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-4">
                        <p className="text-sm font-semibold">
                          Claim link for {createdInvite.email}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          Expires {new Date(createdInvite.expires_at).toLocaleString('en-GB')}
                        </p>
                        <input
                          className="mt-3"
                          readOnly
                          value={inviteLink}
                          onFocus={(event) => event.currentTarget.select()}
                        />
                        <p className="mt-2 text-xs text-slate-600">
                          Copy and send this URL over a trusted channel. The token will not be shown
                          after leaving this page.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Register a school-managed API</CardTitle>
                    <CardDescription>
                      Save the school’s HTTPS API address. This is not a database URL; routing stays
                      disabled until verification is implemented and completed.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form
                      className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] md:items-end"
                      onSubmit={(event) => void registerSchoolEndpoint(event)}
                    >
                      <Field label="School">
                        <select
                          className="h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                          required
                          value={endpointForm.schoolId}
                          onChange={(event) =>
                            setEndpointForm({ ...endpointForm, schoolId: event.target.value })
                          }
                        >
                          <option value="">Choose school</option>
                          {schools
                            .filter((item) => item.hosting_mode === 'school_managed')
                            .map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name} ({item.code})
                              </option>
                            ))}
                        </select>
                      </Field>
                      <Field label="School API HTTPS address">
                        <input
                          type="url"
                          required
                          placeholder="https://cbt-api.school.example"
                          value={endpointForm.endpoint}
                          onChange={(event) =>
                            setEndpointForm({ ...endpointForm, endpoint: event.target.value })
                          }
                        />
                      </Field>
                      <Button disabled={busy || !endpointForm.schoolId} type="submit">
                        Save address
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </>
            )}
            {section === 'devices' && (
              <Card>
                <CardHeader>
                  <CardTitle>School servers</CardTitle>
                  <CardDescription>
                    Heartbeat, backups, software versions, and health alerts.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <DataTable
                    headers={[
                      'School',
                      'Server',
                      'Status',
                      'Version',
                      'Last seen',
                      'Backup',
                      'Health',
                      'Action',
                    ]}
                    rows={devices.map((item) => [
                      <span key="school">
                        {item.school_name || item.school_code || item.school_id}
                      </span>,
                      item.name,
                      <Badge
                        key="status"
                        variant={item.status === 'active' ? 'success' : 'secondary'}
                      >
                        {item.status}
                      </Badge>,
                      item.software_version || '—',
                      item.last_seen_at
                        ? new Date(item.last_seen_at).toLocaleString('en-GB')
                        : 'Never',
                      item.last_backup_at
                        ? new Date(item.last_backup_at).toLocaleDateString('en-GB')
                        : 'None',
                      item.health_flags.length
                        ? item.health_flags.map((flag) => flag.code).join(', ')
                        : 'Healthy',
                      item.status === 'revoked' ? (
                        '—'
                      ) : (
                        <Button
                          key="revoke"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void revokeDevice(item.id)}
                        >
                          Revoke
                        </Button>
                      ),
                    ])}
                    empty="No school servers have activated."
                  />
                </CardContent>
              </Card>
            )}
            {section === 'releases' && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle>Publish software release</CardTitle>
                    <CardDescription>
                      Release metadata drives school-server update offers.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form
                      className="grid gap-3 md:grid-cols-2"
                      onSubmit={(event) => void publishRelease(event)}
                    >
                      <Field label="Version">
                        <input
                          required
                          pattern="[0-9]+\\.[0-9]+\\.[0-9]+"
                          placeholder="1.2.0"
                          value={releaseForm.version}
                          onChange={(event) =>
                            setReleaseForm({ ...releaseForm, version: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Channel">
                        <select
                          value={releaseForm.channel}
                          onChange={(event) =>
                            setReleaseForm({ ...releaseForm, channel: event.target.value })
                          }
                        >
                          <option value="stable">Stable</option>
                          <option value="beta">Beta</option>
                        </select>
                      </Field>
                      <Field label="Download URL">
                        <input
                          required
                          type="url"
                          value={releaseForm.download_url}
                          onChange={(event) =>
                            setReleaseForm({ ...releaseForm, download_url: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="SHA-256">
                        <input
                          required
                          minLength={64}
                          maxLength={64}
                          value={releaseForm.sha256}
                          onChange={(event) =>
                            setReleaseForm({
                              ...releaseForm,
                              sha256: event.target.value.toLowerCase(),
                            })
                          }
                        />
                      </Field>
                      <Field label="Minimum supported version">
                        <input
                          placeholder="1.0.0"
                          value={releaseForm.min_supported}
                          onChange={(event) =>
                            setReleaseForm({ ...releaseForm, min_supported: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Release notes">
                        <textarea
                          rows={3}
                          maxLength={2000}
                          value={releaseForm.notes}
                          onChange={(event) =>
                            setReleaseForm({ ...releaseForm, notes: event.target.value })
                          }
                        />
                      </Field>
                      <div>
                        <Button disabled={busy} type="submit">
                          Publish release
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Release history</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      headers={['Version', 'Channel', 'Minimum', 'Published', 'Download']}
                      rows={releases.map((item) => [
                        item.version,
                        item.channel,
                        item.min_supported || '—',
                        new Date(item.published_at).toLocaleString('en-GB'),
                        <a
                          key={item.id}
                          className="text-blue-700 underline"
                          href={item.download_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open file
                        </a>,
                      ])}
                      empty="No releases published."
                    />
                  </CardContent>
                </Card>
              </>
            )}
          </main>
        </div>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field-label">
      {label}
      {children}
    </label>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">
          {/^(0|[1-9]\d*)$/.test(value) ? <MetricCount value={Number(value)} /> : value}
        </CardTitle>
      </CardHeader>
    </Card>
  );
}
function MetricCount({ value }: { value: number }) {
  const [reducedMotion, setReducedMotion] = useState(true);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  if (reducedMotion) return <>{value}</>;
  return (
    <>
      <span className="sr-only">{value}</span>
      <NumberTicker value={value} aria-hidden="true" className="tracking-normal" />
    </>
  );
}
function DataTable({
  headers,
  rows,
  empty,
}: {
  headers: string[];
  rows: React.ReactNode[][];
  empty: string;
}) {
  return rows.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((item) => (
              <th key={item}>{item}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((item, cell) => (
                <td key={cell}>{item}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="py-4 text-sm text-slate-500">{empty}</p>
  );
}
