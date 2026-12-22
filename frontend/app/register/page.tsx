'use client';

import { Building2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { validateEmailField } from '@/lib/validators';
import type { AuthUser } from '@/lib/types';

export default function RegisterPage() {
  const [accountType, setAccountType] = useState<'COURIER_TENANT' | 'CUSTOMER'>('COURIER_TENANT');
  const [companyName, setCompanyName] = useState('');
  const [companySlug, setCompanySlug] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [password, setPassword] = useState('');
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
      const payload =
        accountType === 'COURIER_TENANT'
          ? {
              accountType: 'COURIER_TENANT',
              companyName,
              companySlug: companySlug.toLowerCase(),
              adminName: name,
              email,
              password,
            }
          : {
              accountType: 'CUSTOMER',
              name,
              email,
              password,
            };

      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(payload),
      });

      setSession(res.token, res.user);
      toast.success('Account created successfully!');
      router.push(res.user.role === 'TENANT_ADMIN' ? '/dashboard' : '/');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border bg-card p-7 shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Building2 className="size-5 text-primary" />
          Create Trackora Account
        </h1>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
          <button
            type="button"
            onClick={() => setAccountType('COURIER_TENANT')}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              accountType === 'COURIER_TENANT' ? 'bg-background shadow-sm' : 'text-muted-foreground'
            }`}
          >
            Courier Company
          </button>
          <button
            type="button"
            onClick={() => setAccountType('CUSTOMER')}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              accountType === 'CUSTOMER' ? 'bg-background shadow-sm' : 'text-muted-foreground'
            }`}
          >
            Customer
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
          {accountType === 'COURIER_TENANT' && (
            <>
              <div>
                <label className="text-sm font-medium">Company Name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    setCompanySlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, ''),
                    );
                  }}
                  placeholder="Apex Express Logistics"
                  className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Tenant Slug</label>
                <input
                  type="text"
                  required
                  value={companySlug}
                  onChange={(e) => setCompanySlug(e.target.value)}
                  placeholder="apex-express"
                  className="mt-1 h-10 w-full rounded-md border bg-background px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-ring/50"
                />
              </div>
            </>
          )}

          <div>
            <label className="text-sm font-medium">
              {accountType === 'COURIER_TENANT' ? 'Admin Name' : 'Full Name'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ananya Deshmukh"
              className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
            />
          </div>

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
              placeholder="you@company.com"
              className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
            />
            {emailError && <p className="mt-1 text-xs text-destructive">{emailError}</p>}
          </div>

          <div>
            <label className="text-sm font-medium">Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
            />
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Already registered?{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
