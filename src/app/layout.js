import './global.css';
import { AuthGuard } from '@/lib/AuthGuard'

import { ToastProvider } from '@/components/ui/toast'

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
      <AuthGuard>
          <ToastProvider>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
          {children}
        </div>
            </ToastProvider>
        </AuthGuard>
      </body>
    </html>
  );
}
