'use client';

import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

interface ParcelQrScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onScanError?: (message: string) => void;
}

export function ParcelQrScanner({ onScanSuccess, onScanError }: ParcelQrScannerProps) {
  const reactId = useId().replace(/:/g, '');
  const elementId = `qr-reader-${reactId}`;
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  const handledRef = useRef(false);
  const onSuccessRef = useRef(onScanSuccess);
  const onErrorRef = useRef(onScanError);

  useEffect(() => {
    onSuccessRef.current = onScanSuccess;
    onErrorRef.current = onScanError;
  }, [onScanSuccess, onScanError]);

  useEffect(() => {
    let mounted = true;
    const scanner = new Html5Qrcode(elementId);

    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (!mounted || handledRef.current) return;
          handledRef.current = true;
          onSuccessRef.current(decodedText);
          setTimeout(() => {
            handledRef.current = false;
          }, 1500);
        },
        () => {
          // Ignore per-frame decode misses while scanning
        },
      )
      .then(() => {
        if (mounted) setActive(true);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        const msg =
          err instanceof Error && err.message.toLowerCase().includes('permission')
            ? 'Camera permission denied. Please allow camera access or use manual tracking ID entry below.'
            : 'Unable to start rear camera. Check camera permissions or use manual tracking ID entry below.';
        setCameraError(msg);
        onErrorRef.current?.(msg);
      });

    return () => {
      mounted = false;
      if (scanner.isScanning) {
        void scanner.stop().catch(() => {});
      }
      void Promise.resolve(scanner.clear()).catch(() => {});
    };
  }, [elementId]);

  if (cameraError) {
    return (
      <div className="rounded-xl border border-dashed bg-muted/40 p-6 text-center space-y-2">
        <CameraOff className="mx-auto size-8 text-muted-foreground" />
        <p className="text-sm font-medium text-destructive">{cameraError}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Camera className="size-3.5 text-primary" />
          {active ? 'Rear camera active — point at parcel QR code' : 'Starting rear camera...'}
        </span>
      </div>
      <div
        id={elementId}
        className="overflow-hidden rounded-xl border bg-black min-h-[260px]"
      />
    </div>
  );
}
