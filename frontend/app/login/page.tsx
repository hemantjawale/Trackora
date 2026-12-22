'use client';

import { LogIn } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { validateEmailField } from '@/lib/validators';
import type { AuthUser } from '@/lib/types';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { setSession } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errMsg = validateEmailField(email, true);
    if (errMsg) {
      setEmailError(errMsg);
      return;
    }
    setEmailError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email, password }),
      });

      setSession(res.token, res.user);
      toast.success(`Welcome back, ${res.user.name}`);

      if (res.user.role === 'SUPER_ADMIN') router.push('/admin');
      else if (res.user.role === 'TENANT_ADMIN') router.push('/dashboard');
      else if (res.user.role === 'DELIVERY_AGENT') router.push('/agent');
      else router.push('/my-shipments');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border bg-card p-7 shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <LogIn className="size-5 text-primary" />
          Sign in to Trackora
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Access your Super Admin, Courier Company, Agent, or Customer account.
        </p>

        <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                const val = e.target.value;
                setEmail(val);
                setEmailError(val.trim() ? validateEmailField(val, true) : '');
              }}
              placeholder="admin@swiftline.io"
              className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
            />
            {emailError && <p className="mt-1 text-xs text-destructive">{emailError}</p>}
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Password</label>
              <Link href="/forgot-password" className="text-xs text-primary hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <div className="mt-6 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground space-y-1">
          <p className="font-semibold text-foreground">Seeded Demo Accounts (Password: Password123!)</p>
          <p>Super Admin: superadmin@trackora.io</p>
          <p>Courier Admin: admin@swiftline.io</p>
          <p>Delivery Agent: agent@swiftline.io</p>
        </div>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          New courier company?{' '}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Onboard here
          </Link>
        </p>
      </div>
    </div>
  );
}
