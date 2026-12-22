import { Mail, MapPin, Truck } from 'lucide-react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Truck className="size-4" />
              </span>
              <span className="text-lg font-bold">Trackora</span>
            </Link>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Multi-tenant courier tracking & logistics operations platform built for real-time
              visibility, hub route optimization, and verified doorstep delivery.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold">Platform</h3>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li>
                <Link href="/" className="hover:text-foreground transition-colors">
                  Track a Parcel
                </Link>
              </li>
              <li>
                <Link href="/track/TRK-DEMO-1001" className="hover:text-foreground transition-colors">
                  Live Tracking Demo
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-foreground transition-colors">
                  Onboard Courier Company
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold">Portals</h3>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li>
                <Link href="/login" className="hover:text-foreground transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-foreground transition-colors">
                  Courier Admin Console
                </Link>
              </li>
              <li>
                <Link href="/agent" className="hover:text-foreground transition-colors">
                  Delivery Agent Portal
                </Link>
              </li>
              <li>
                <Link href="/my-shipments" className="hover:text-foreground transition-colors">
                  Customer Shipments
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold">Contact</h3>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <Mail className="size-3.5 shrink-0" />
                <span>support@trackora.io</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="size-3.5 shrink-0" />
                <span>Andheri East, Mumbai, MH, India</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-6 text-xs text-muted-foreground">
          <p>© 2026 Trackora Logistics SaaS. All rights reserved.</p>
          <p className="font-mono">PostgreSQL · Express · Next.js · Redis</p>
        </div>
      </div>
    </footer>
  );
}
