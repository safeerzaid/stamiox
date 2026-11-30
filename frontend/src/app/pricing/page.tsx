import { redirect } from 'next/navigation';

/** StampDraw is free — there are no plans. Old links to /pricing go to the templates. */
export default function PricingPage() {
  redirect('/templates');
}
