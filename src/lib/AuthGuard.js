'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';

// Protected routes that require authentication
const protectedRoutes = ['/dashboard'];
// Public routes that should redirect to dashboard if already authenticated
const authRoutes = ['/auth/signin', '/auth/register'];

export function AuthGuard({ children }) {
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (user) => {

      if (user) {
        // If user is logged in and tries to access auth routes, redirect to dashboard
        if (authRoutes.includes(path)) {
          router.push('/dashboard');
        }
      } else {
        // If user is not logged in and tries to access protected routes, redirect to signin
        if (protectedRoutes.includes(path)) {
          router.push('/auth/signin');
        }
      }
    });

    return () => unsubscribe();
  }, [path, router]);

  if (!auth && (protectedRoutes.includes(path) || authRoutes.includes(path))) {
    return (
      <main className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-2xl font-semibold">Sign-in is unavailable</h1>
        <p>Configure Firebase to access the question dashboard.</p>
        <Link href="/prep" className="text-blue-700 underline">Open Leadership Prep</Link>
      </main>
    );
  }

  return children;
}
