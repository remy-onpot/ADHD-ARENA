import { redirect } from 'next/navigation';

// ============================================
// Home Page
// Redirects to the Arena page
// ============================================

export default function HomePage() {
  // Redirect to the arena page
  redirect('/arena');
}
