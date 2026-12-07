import { redirect } from 'next/navigation';
import { ROUTES } from '@/lib/routes';

/** The city is the home screen. */
export default function Home() {
  redirect(ROUTES.city);
}
