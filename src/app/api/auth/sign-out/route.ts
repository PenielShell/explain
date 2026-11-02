import {createServerSupabase, isAuthConfigured} from "@/lib/supabase-server";

export async function POST() {
  if (!isAuthConfigured()) return Response.json({signedOut: true});

  const supabase = await createServerSupabase();
  await supabase.auth.signOut();

  return Response.json({signedOut: true});
}
