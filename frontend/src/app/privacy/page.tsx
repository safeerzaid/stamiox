import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy | StampDraw',
  description: 'What StampDraw collects, why, how long it is kept and who can see it.',
};

const UPDATED = '1 December 2026';

/** Plain-language privacy policy. Keep it in step with what the code really collects. */
export default function PrivacyPage() {
  return (
    <main className="site-container py-14 sm:py-20">
      <article className="max-w-3xl mx-auto text-slate-700 dark:text-slate-300 [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-[22px] [&_h2]:font-semibold [&_h2]:text-slate-900 dark:[&_h2]:text-white [&_p]:text-[16px] [&_p]:leading-relaxed [&_li]:text-[16px] [&_li]:leading-relaxed [&_ul]:mt-2 [&_ul]:space-y-1.5 [&_ul]:list-disc [&_ul]:pl-6">
        <h1 className="text-[32px] sm:text-[40px] font-bold tracking-tight text-slate-900 dark:text-white">Privacy Policy</h1>
        <p className="mt-2 text-slate-500">Last updated: {UPDATED}</p>
        <p className="mt-6">
          StampDraw is run by Clixdot Technologies. This page explains, in plain words, what we keep about you when you use StampDraw,
          why, for how long, and who can see it.
        </p>

        <h2>What we keep</h2>
        <ul>
          <li>
            <b>Your account:</b> name, username, mobile number and email address. Your password is never stored as written: only a one-way
            scrambled form of it (Argon2id) that cannot be turned back into the password.
          </li>
          <li>
            <b>Your work:</b> the designs and templates you save, the templates you mark as favourites, and a record of each download
            (format, name, time) so your download allowance can be counted.
          </li>
          <li>
            <b>AI design help:</b> how often you use it and whether it worked (to apply fair-use limits). The words you type are sent to the
            AI service to make the design and are not kept in your account.
          </li>
          <li>
            <b>Login activity:</b> for every login, logout and password reset we record the time, whether it worked, how you logged in (email,
            username or mobile number), your IP address, your device type, browser and operating system, and — only when our hosting
            provider supplies it — an approximate location (country, region or city). We never record the password or the details you typed.
          </li>
          <li>
            <b>Cookies:</b> one login cookie that keeps you signed in. It cannot be read by scripts on the page and is not used for advertising.
            We also remember a few display choices (such as dark mode) in your own browser.
          </li>
        </ul>

        <h2>How long we keep it</h2>
        <ul>
          <li>Login activity: <b>90 days</b>, then it is deleted automatically.</li>
          <li>Your account, designs, favourites and download records: until you delete them or your account.</li>
          <li>Records of admin access to accounts: kept for security and not shown to other users.</li>
        </ul>

        <h2>Why we keep it</h2>
        <ul>
          <li>To run your account and keep your designs.</li>
          <li>To keep accounts safe: spot unusual logins, stop password guessing and help you if your account is misused.</li>
          <li>To apply the free download and AI limits fairly.</li>
        </ul>

        <h2>Who can see it</h2>
        <ul>
          <li>You can see your own designs, downloads, active sessions and login history under <Link href="/account" className="text-[#1a47b0] underline">My account</Link>.</li>
          <li>
            Our support administrators can see the list of accounts and basic details. Only a small number of senior administrators can look
            at an account's designs or login activity, only for support or security reasons, and every such look is recorded.
          </li>
          <li>We do not sell your information. Emails are sent through our email provider only to deliver messages you asked for (such as confirming your email or resetting your password).</li>
        </ul>

        <h2>Your choices</h2>
        <ul>
          <li>You can change your details, sign out other devices and delete your designs at any time.</li>
          <li>To ask for a copy of your information or to close your account, contact us through the Help center.</li>
        </ul>

        <p className="mt-10 text-slate-500">
          Questions? Visit the <Link href="/resources/help-center" className="text-[#1a47b0] underline">Help center</Link>.
        </p>
      </article>
    </main>
  );
}
