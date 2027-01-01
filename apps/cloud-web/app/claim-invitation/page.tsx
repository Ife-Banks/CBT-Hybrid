'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, GraduationCap, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function ClaimInvitationPage() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [claimed, setClaimed] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    setToken(url.searchParams.get('token') || '');
    url.searchParams.delete('token');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (password !== confirm) { setError('The passwords do not match.'); return; }
    if (password.length < 10) { setError('Use at least 10 characters for your password.'); return; }
    setBusy(true);
    try { await api('/invitations/admin/claim', { method: 'POST', body: JSON.stringify({ token, password }) }); setClaimed(true); }
    catch (caught) { setError((caught as Error).message); }
    finally { setBusy(false); }
  }

  return <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
    <Card className="w-full max-w-lg shadow-sm">
      <CardHeader>
        <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-blue-700 text-white"><GraduationCap size={23} /></div>
        <CardTitle className="text-2xl">{claimed ? 'Invitation accepted' : 'Set up your School Admin account'}</CardTitle>
        <CardDescription>{claimed ? 'Your account is active. Sign in to your school workspace and finish authenticator setup.' : 'Choose a private password to accept your single-use School Admin invitation.'}</CardDescription>
      </CardHeader>
      <CardContent>
        {claimed ? <div className="space-y-4"><div className="flex gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 size={19} className="shrink-0" /><p>Your invitation has been used and your account is ready. You will be asked to configure two-step verification after signing in.</p></div><Button asChild><Link href="/sch-admin">Continue to School Admin</Link></Button></div> : <form className="space-y-4" onSubmit={(event) => void submit(event)}>
          {!token && <p className="error-box" role="alert">This link has no invitation token. Open the full link provided by your platform administrator.</p>}
          <label className="field-label">New password<input autoComplete="new-password" type="password" minLength={10} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <label className="field-label">Confirm password<input autoComplete="new-password" type="password" minLength={10} required value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
          <p className="flex items-start gap-2 text-xs text-slate-500"><ShieldCheck size={15} className="mt-0.5 shrink-0" />At least 10 characters. This invitation can only be claimed once and expires after 7 days.</p>
          {error && <p className="error-box" role="alert">{error}</p>}
          <Button className="w-full" disabled={busy || !token} type="submit">{busy ? 'Activating account…' : 'Accept invitation'}</Button>
        </form>}
      </CardContent>
    </Card>
  </main>;
}
