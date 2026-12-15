import { redirect } from 'next/navigation'

// License Tracker is hidden for now: every /license-tracker URL goes to the
// dashboard. Delete this file (and uncomment the nav entry in
// src/lib/constants/navigation.ts) to bring it back. The pages are untouched.
export default function LicenseTrackerLayout(_props: { children: React.ReactNode }) {
  redirect('/dashboard')
}
