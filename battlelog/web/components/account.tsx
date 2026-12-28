import { t, tMessage } from '../lib/i18n';
import { SteamSignIn } from './steam-signin';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
export async function accountRequest(body?: unknown) { const response = await fetch('/api/auth', { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined }); const data = await response.json() as {
    error?: string;
    authenticated?: boolean;
    username?: string;
    migrationHandle?: string;
    hasPassword?: boolean;
    canSetPassword?: boolean;
    recoveryCode?: string;
}; if (!response.ok)
    throw new Error(data.error || t("Account request failed")); return data; }
export function AccountForm({ signedIn = false }: {
    signedIn?: boolean;
}) {
    const cache = useQueryClient();
    const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
    const [error, setError] = useState(''), [busy, setBusy] = useState(false), [recovery, setRecovery] = useState('');
    const status = useQuery({ queryKey: ['account'], queryFn: () => accountRequest(), staleTime: 0, retry: 1 });
    async function submit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const form = e.currentTarget, f = new FormData(form);
        setBusy(true);
        setError('');
        try {
            const data = await accountRequest(signedIn ? { action: status.data?.hasPassword===false?'setPassword':'changePassword', current: f.get('current'), password: f.get('password') } : { action: mode, username: f.get('username'), password: f.get('password'), code: f.get('code'), migrate: f.get('migrate') === 'on' });
            form.reset();
            if (data.recoveryCode) {
                setRecovery(data.recoveryCode);
                await cache.invalidateQueries({ queryKey: ['account'] });
            }
            else {
                await cache.resetQueries();
            }
        }
        catch (e) {
            setError(tMessage((e as Error).message));
        }
        finally {
            setBusy(false);
        }
    }
    if (recovery)
        return <section className="space-y-3"><h3 className="text-lg">{t("Save your recovery code")}</h3><p className="text-sm text-dim">{t("Keep this code in your password manager. It replaces email recovery. Anyone with it can reset your password. It is shown only now.")}</p><code className="block p-3 bg-black/30 text-xs break-all select-all">{recovery}</code><p className="text-xs text-dim">{t("A new code replaces any previous recovery code.")}</p><button className="btn-primary" onClick={async () => { setRecovery(''); await cache.resetQueries(); }}>{t("I saved it — continue")}</button></section>;
    return <section className="space-y-3"><h2 className="text-lg">{signedIn ? t("Account security") : t("Your Reborn account")}</h2>{!signedIn && <div className="flex flex-wrap gap-2" role="group" aria-label={t("Account actions")}><button className="section-tab" type="button" aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setError(''); }}>{t("Sign in")}</button><button className="section-tab" type="button" aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError(''); }}>{t("Register")}</button><button className="section-tab" type="button" aria-pressed={mode === 'recover'} onClick={() => { setMode('recover'); setError(''); }}>{t("Recover")}</button></div>}
 <form onSubmit={submit} className="space-y-3" key={mode}>
 {!signedIn && <label className="block text-xs">{t("Login name")}<input className="bl-input w-full mt-1" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_]+"/></label>}
 {signedIn && status.data?.hasPassword!==false && <label className="block text-xs">{t("Current password")}<input className="bl-input w-full mt-1" name="current" type="password" autoComplete="current-password" required maxLength={128}/></label>}
 {mode === 'recover' && !signedIn && <label className="block text-xs">{t("Recovery code")}<input className="bl-input w-full mt-1" name="code" required minLength={64} maxLength={64} autoComplete="off" spellCheck={false}/></label>}
 <label className="block text-xs">{signedIn || mode === 'recover' ? t("New password") : t("Password")}<input className="bl-input w-full mt-1" name="password" type="password" required minLength={!signedIn && mode === 'login' ? 1 : 12} maxLength={128} autoComplete={!signedIn && mode === 'login' ? 'current-password' : 'new-password'}/></label>
 {(signedIn || mode !== 'login') && <p className="text-xs text-dim">{t("Use a unique password of at least 12 characters. Do not reuse your EA password.")}</p>}
 {!signedIn && mode === 'register' && status.data?.migrationHandle && <label className="block text-xs"><input name="migrate" type="checkbox" className="!inline !w-auto" defaultChecked/>{" "}{t("Transfer my existing @{0} profile, friends and chat history.", status.data.migrationHandle)}</label>}
 {signedIn && status.data?.hasPassword===false && <p className="text-xs text-dim">{t("Your Reborn login name is")}{" "}{status.data.username}. {status.data.canSetPassword?t("Choose a password to add another sign-in method."):t("Sign out and sign back in with Steam to set a password.")}</p>}
 {signedIn && <p className="text-xs text-dim">{t("Changing your password signs out other devices and replaces your recovery code.")}</p>}
 <button className="btn-primary" disabled={busy||(signedIn&&status.data?.hasPassword===false&&!status.data.canSetPassword)}>{busy ? t("Please wait…") : signedIn ? (status.data?.hasPassword===false?t("Set Reborn password"):t("Change password")) : mode === 'register' ? t("Create Reborn account") : mode === 'recover' ? t("Reset password") : t("Sign in")}</button>
 </form>{error && <p role="alert" className="text-sm text-orange-300">{error}</p>}
 {!signedIn && <><div className="border-t border-line pt-4"><SteamSignIn/></div><p className="text-xs text-dim">{t("Already have a Reborn account? Sign in above, then connect Steam from Connected accounts to keep your profile together.")}</p></>}
 </section>;
}
