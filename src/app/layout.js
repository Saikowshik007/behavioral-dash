import './global.css';

export const metadata = {
  title: 'Leadership Prep',
  description: 'Build a story library and practice leadership interview answers.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
