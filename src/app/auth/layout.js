'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { auth } from '@/lib/firebase';

export default function AuthLayout({ children }) {
  const router = useRouter();

  useEffect(() => {
    if (!auth) return;
    let active = true;
    auth.authStateReady().then(() => {
      if (active && auth.currentUser) router.replace('/');
    });
    return () => { active = false; };
  }, [router]);

  if (!auth) {
    return (
      <main className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-2xl font-semibold">Sign-in is unavailable</h1>
        <p>Configure Firebase to sign in and sync your story library.</p>
        <Link href="/" className="text-blue-700 underline">Return to Leadership Prep</Link>
      </main>
    );
  }

  return (
    <>
      <Link href="/" className="absolute left-4 top-4 z-10 text-sm font-medium text-emerald-800 underline">
        Back to Leadership Prep
      </Link>
      {children}
    </>
  );
}
