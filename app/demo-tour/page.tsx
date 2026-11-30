import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isDemoMode } from '@/lib/demo-mode';
import { DemoTour } from '@/features/demo/components/demo-tour';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Demo Tour · CampusHire' };

/** The guided demo tour. Exists only in demo mode (lib/demo-mode.ts). */
export default function DemoTourPage() {
  if (!isDemoMode()) notFound();
  return <DemoTour />;
}
