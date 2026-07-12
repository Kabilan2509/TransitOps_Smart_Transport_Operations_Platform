import './globals.css';

export const metadata = {
  title: 'TransitOps — Smart Transport Operations',
  description: 'Centralized platform for managing transport operations — vehicles, drivers, trips, maintenance, and analytics.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='28' font-size='28'>🚛</text></svg>" />
      </head>
      <body>{children}</body>
    </html>
  );
}
