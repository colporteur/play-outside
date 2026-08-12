import './globals.css';

export const metadata = {
  title: 'Play Outside? — Child Care Weather Watch',
  description:
    'Is it safe for children to play outside right now? A quick green/yellow/red answer based on the Child Care Weather Watch chart.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1d4ed8',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
