'use client';

import { ArrowLeft, KeyRound, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { validateEmailField } from '@/lib/validators';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    const errMsg = validateEmailField(email, true);
    if (errMsg) {
      setEmailError(errMsg);
      return;
    }
    setEmailError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email }),
      });
      toast.success(res.message);
      setStep('reset');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to request OTP');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error('Enter the 6-digit OTP sent to your email');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          email,
          otp: otp.trim(),
          newPassword,
        }),
      });
      toast.success(res.message);
      router.push('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border bg-card p-7 shadow-sm space-y-5">
        <div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to Sign in
          </Link>
          <h1 className="mt-2 text-2xl font-bold flex items-center gap-2">
            {step === 'request' ? (
              <Mail className="size-5 text-primary" />
            ) : (
              <KeyRound className="size-5 text-primary" />
            )}
            {step === 'request' ? 'Forgot Password' : 'Reset Password'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {step === 'request'
              ? 'Enter your registered email to receive a 6-digit OTP via Brevo.'
              : `Enter the 6-digit OTP sent to ${email} and choose a new password.`}
          </p>
        </div>

        {step === 'request' ? (
          <form noValidate onSubmit={handleRequestOtp} className="space-y-4">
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
                className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
              />
              {emailError && <p className="mt-1 text-xs text-destructive">{emailError}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Sending OTP...' : 'Send 6-Digit OTP'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="text-sm font-medium">6-Digit OTP</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-mono text-sm tracking-widest outline-none focus:ring-2 focus:ring-ring/50"
              />
            </div>
            <div>
              <label className="text-sm font-medium">New Password (min 8 chars)</label>
              <input
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Resetting...' : 'Verify OTP & Reset Password'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => setStep('request')}
            >
              Resend OTP or change email
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
