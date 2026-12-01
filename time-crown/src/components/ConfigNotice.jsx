import { LogoMark } from './Logo';

/** Shown instead of the app when the Supabase environment variables are missing. */
export default function ConfigNotice() {
  return (
    <main className="config-notice">
      <LogoMark size={56} />
      <h1>TIME CROWN</h1>
      <p>The store isn’t connected to its database yet.</p>
      <ol>
        <li>Copy <code>.env.example</code> to <code>.env</code></li>
        <li>Fill in <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> from Supabase → Project Settings → API</li>
        <li>Restart <code>npm run dev</code> (on Vercel: add both as Environment Variables and redeploy)</li>
      </ol>
    </main>
  );
}