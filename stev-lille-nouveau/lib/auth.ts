import { createClient } from "@/lib/supabase/server";

export type Role = "direction" | "agent";

export async function getCurrentProfile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile, error } = await supabase
    .from("profiles")
.select("id, display_name, role, can_create_sessions")
.eq("id", user.id)
.maybeSingle();
  console.log("PROFIL SESSION :", profile, error);
  console.log("GET CURRENT PROFILE EXECUTED");
  return { supabase, user, profile };
}

export async function requireRole(roles: Role[]) {
  const result = await getCurrentProfile();
  if (!result.user || !result.profile || !roles.includes(result.profile.role as Role)) {
    throw new Error("Accès non autorisé.");
  }
  return result;
}
