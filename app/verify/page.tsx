import { checkDatabaseConnection } from "@/server/actions/connection";
import { hasSupabaseConfig } from "@/utils/supabase/config";

export default async function DatabaseTest() {
  if (!hasSupabaseConfig()) {
    return (
      <main>
        <h1>Supabase configuration required</h1>
        <p>
          Set NEXT_PUBLIC_SUPABASE_URL and
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in a local .env file.
        </p>
      </main>
    );
  }

  const result = await checkDatabaseConnection();
  if (!result.ok) {
    return (
      <main>
        <h1>Database Connection Failed</h1>
        <p>{result.error}</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Supabase Connected</h1>

      {result.data.authenticated ? (
        <>
          <p>Supabase Auth and PostgreSQL are responding.</p>
          <p>Profile records retrieved: {result.data.records}</p>
        </>
      ) : (
        <>
          <p>Supabase is configured and the Data API is responding.</p>
          <p>Sign in to verify access to your RLS-protected profile.</p>
        </>
      )}
    </main>
  );
}
