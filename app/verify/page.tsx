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

      <p>PostgreSQL database is responding.</p>

      <p>Records retrieved: {result.data}</p>
    </main>
  );
}
