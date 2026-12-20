'use client';

import { LogOut, PackageSearch, ShieldCheck, Truck, UserCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';

export function Navbar() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const dashboardHref =
    user?.role === 'SUPER_ADMIN'
      ? '/admin'
      : user?.role === 'TENANT_ADMIN'
        ? '/dashboard'
        : user?.role === 'DELIVERY_AGENT'
          ? '/agent'
          : '/my-shipments';

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Truck className="size-4" />
            </span>
            <span className="text-lg">Trackora</span>
          </Link>

          <nav className="hidden items-center gap-4 text-sm text-muted-foreground sm:flex">
            <Link href="/" className="hover:text-foreground transition-colors flex items-center gap-1.5">
              <PackageSearch className="size-4" />
              Track Package
            </Link>
            {user && (
              <Link
                href={dashboardHref}
                className="hover:text-foreground transition-colors flex items-center gap-1.5 font-medium text-foreground"
              >
                <ShieldCheck className="size-4" />
                {user.role === 'SUPER_ADMIN'
                  ? 'Super Admin'
                  : user.role === 'TENANT_ADMIN'
                    ? 'Courier Console'
                    : user.role === 'DELIVERY_AGENT'
                      ? 'Agent Portal'
                      : 'My Shipments'}
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden items-center gap-2 text-sm md:flex">
                <UserCircle className="size-4 text-muted-foreground" />
                <span className="font-medium">{user.name}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {user.role.replace('_', ' ')}
                </span>
              </div>
              {user.role !== 'CUSTOMER' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(dashboardHref)}
                  className="sm:hidden"
                >
                  Portal
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  logout();
                  router.push('/login');
                }}
              >
                <LogOut className="mr-1.5 size-4" />
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Onboard Courier</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
