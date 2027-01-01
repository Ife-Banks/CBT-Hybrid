import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Teacher | Schooldesk',
  robots: { index: false, follow: false },
};
export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
