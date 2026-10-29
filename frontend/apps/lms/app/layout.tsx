import type {Metadata} from 'next';
import './globals.css'; // Global styles
import { AuthProvider } from "@/components/AuthProvider";

export const metadata: Metadata = {
  title: 'Adityanveshan Swadhyaya Vedika',
  description: 'Minimalist futuristic 3D LMS self-study portal, live vedika classes, gamified progress, quizzes, notes, and doubt solving for Nasven.',
  openGraph: {
    title: 'Adityanveshan Swadhyaya Vedika',
    description: 'Minimalist futuristic 3D LMS self-study portal, live vedika classes, gamified progress, quizzes, notes, and doubt solving for Nasven.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Adityanveshan Swadhyaya Vedika',
    description: 'Minimalist futuristic 3D LMS self-study portal, live vedika classes, gamified progress, quizzes, notes, and doubt solving for Nasven.',
  },
};


export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
