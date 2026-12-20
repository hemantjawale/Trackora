'use client';

import { Camera, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (trackingId: string) => void;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

function extractTrackingId(raw: string): string {
  const trimmed = raw.trim();
  try {
    const parsed = JSON.parse(trimmed) as { trackingId?: string };
    if (parsed.trackingId) return parsed.trackingId.toUpperCase();
  } catch {
    // raw text tracking ID
  }
  return trimmed.toUpperCase();
}

export function QrScannerModal({ open, onClose, onDetected }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let active = true;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
      }
    ).BarcodeDetector;

    if (!DetectorCtor || !navigator.mediaDevices?.getUserMedia) {
      Promise.resolve().then(() => {
        if (active) {
          setError(
            'Camera BarcodeDetector is not supported in this browser. Enter the Tracking ID manually in the search bar.',
          );
        }
      });
      return () => {
        active = false;
      };
    }

    const detector = new DetectorCtor({ formats: ['qr_code', 'code_128', 'ean_13'] });

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((mediaStream) => {
        if (!active) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          void videoRef.current.play();
        }
        timer = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const match = codes.find((c) => Boolean(c.rawValue));
            if (match?.rawValue) {
              onDetected(extractTrackingId(match.rawValue));
              onClose();
            }
          } catch {
            // ignore transient frame read errors
          }
        }, 400);
      })
      .catch(() => {
        if (active) {
          setError('Camera permission denied or no camera available.');
        }
      });

    return () => {
      active = false;
      if (timer) clearInterval(timer);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2">
            <Camera className="size-4 text-primary" />
            Scan Shipment QR / Barcode
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        {error ? (
          <div className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">{error}</div>
        ) : (
          <div className="overflow-hidden rounded-xl border bg-black">
            <video ref={videoRef} className="aspect-video w-full object-cover" muted playsInline />
          </div>
        )}

        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
