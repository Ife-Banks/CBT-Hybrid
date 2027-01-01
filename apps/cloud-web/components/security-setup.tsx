'use client';

import { FormEvent, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type Setup = { secret: string; otpauth_uri: string };

export function SecuritySetup({ name }: { name: string }) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function begin() {
    setBusy(true); setError('');
    try { setSetup(await api<Setup>('/auth/2fa/setup', { method: 'POST', body: '{}' })); }
    catch (caught) { setError((caught as Error).message); }
    finally { setBusy(false); }
  }

  async function enable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await api<{ recovery_codes: string[] }>('/auth/2fa/enable', { method: 'POST', body: JSON.stringify({ code }) });
      setRecovery(result.recovery_codes);
    } catch (caught) { setError((caught as Error).message); }
    finally { setBusy(false); }
  }

  return <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
    <Card className="w-full max-w-xl shadow-sm">
      <CardHeader>
        <div className="mb-2 flex items-center gap-2"><Badge variant="secondary">ACCOUNT SECURITY</Badge><ShieldCheck size={18} className="text-blue-700" /></div>
        <CardTitle className="text-2xl">Secure {name}</CardTitle>
        <CardDescription>Set up an authenticator app to finish onboarding. Keep the recovery codes somewhere private.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {!setup && !recovery && <><p className="text-sm text-slate-600">Use Google Authenticator, Microsoft Authenticator, 1Password, or another TOTP app. You can enter the setup key manually.</p><Button disabled={busy} onClick={() => void begin()}>{busy ? 'Preparing…' : 'Start authenticator setup'}</Button></>}
        {setup && !recovery && <form onSubmit={(event) => void enable(event)} className="space-y-4">
          <div className="rounded-lg border bg-slate-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Manual setup key</p><code className="mt-2 block break-all text-lg font-semibold tracking-wider">{setup.secret}</code><p className="mt-2 text-xs text-slate-500">Account: {name} · Issuer: CBT School · Type: time-based</p><details className="mt-3 text-xs text-slate-500"><summary className="cursor-pointer">Show authenticator URI</summary><code className="mt-2 block break-all">{setup.otpauth_uri}</code></details></div>
          <label className="field-label">Six-digit code from your authenticator<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} /></label>
          {error && <p className="error-box" role="alert">{error}</p>}
          <Button disabled={busy || code.length !== 6} type="submit">{busy ? 'Verifying…' : 'Verify and enable'}</Button>
        </form>}
        {recovery && <div className="space-y-4"><p className="text-sm text-slate-700">Two-step verification is enabled. Save these one-time recovery codes now; they will not be shown again.</p><div className="grid grid-cols-2 gap-2 rounded-lg border bg-slate-50 p-4 font-mono text-sm">{recovery.map((item) => <code key={item}>{item}</code>)}</div><Button onClick={() => window.location.reload()}>I saved my codes · Continue</Button></div>}
        {error && !recovery && !setup && <p className="error-box" role="alert">{error}</p>}
      </CardContent>
    </Card>
  </main>;
}
