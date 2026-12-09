import { redirect } from 'next/navigation';

export default function StudentGradesRedirectPage() {
  redirect('/courses');
}
