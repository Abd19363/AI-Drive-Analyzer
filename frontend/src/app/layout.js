import "./globals.css";

export const metadata = {
  title: "AI Drive Assistant | Intelligent Google Drive Co-Pilot",
  description: "Secure, intelligent document search and analysis for Google Drive with multi-layer privacy protection.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script src="https://apis.google.com/js/api.js" async defer></script>
      </head>
      <body>{children}</body>
    </html>
  );
}
