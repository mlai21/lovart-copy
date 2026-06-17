import { createClient } from "@/lib/supabase/server";

type Claims = {
  email?: string;
  sub?: string;
};

export async function getRouteContext() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Claims | undefined;

  if (error || !claims?.sub) {
    return {
      error: "Unauthorized",
      status: 401,
      supabase,
      userId: null,
    } as const;
  }

  return {
    claims,
    error: null,
    status: 200,
    supabase,
    userId: claims.sub,
  } as const;
}
