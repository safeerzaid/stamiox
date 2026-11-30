import type { Metadata } from 'next';
import '@/styles/admin.css';
import '@/styles/blog-content.css';
import { AdminRoot } from '@/components/admin/AdminRoot';

export const metadata: Metadata = {
  title: 'StampDraw Admin',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminRoot>{children}</AdminRoot>;
}
