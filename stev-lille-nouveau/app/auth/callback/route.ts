
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

const GUILD_ID = "1575259577727852594";
const DIRECTION_ROLE_ID = "1577012044157288549";
const AGENT_ROLE_ID = "1575273361884319904";

function redirectTo(request: Request, path: string) {
  return NextResponse.redirect(
    new URL(
      path,
      "https://celebrated-delight-production-823d4f32.up.railway.app"
    )
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (!code) {
    return redirectTo(request, "/connexion?erreur=discord");
  }

  const supabase = await createClient();

  const { data, error } =
    await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session || !data.user) {
    return redirectTo(request, "/connexion?erreur=discord");
  }

  const providerToken = data.session.provider_token;

  if (!providerToken) {
    await supabase.auth.signOut();
    return redirectTo(request, "/connexion?erreur=discord");
  }

  const discordResponse = await fetch(
    `https://discord.com/api/v10/users/@me/guilds/${GUILD_ID}/member`,
    {
      headers: {
        Authorization: `Bearer ${providerToken}`,
      },
      cache: "no-store",
    }
  );

  if (!discordResponse.ok) {
    await supabase.auth.signOut();
    return redirectTo(request, "/connexion?erreur=acces_refuse");
  }

  const member = await discordResponse.json();

  const roles: string[] = Array.isArray(member.roles)
    ? member.roles.filter(
        (role: unknown): role is string => typeof role === "string"
      )
    : [];

  const isDirection = roles.includes(DIRECTION_ROLE_ID);
  const isAgent = roles.includes(AGENT_ROLE_ID);

  if (!isDirection && !isAgent) {
    await supabase.auth.signOut();
    return redirectTo(request, "/connexion?erreur=acces_refuse");
  }

  const role = isDirection ? "direction" : "agent";

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    await supabase.auth.signOut();
    return redirectTo(request, "/connexion?erreur=configuration");
  }

  const admin = createAdminClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const metadata = data.user.user_metadata || {};
  const displayName = String(
    metadata.full_name ||
    metadata.name ||
    metadata.user_name ||
    "Membre Discord"
  );

  const { error: profileError } = await admin
    .from("profiles")
    .upsert(
      {
        id: data.user.id,
        display_name: displayName,
        role,
      },
      { onConflict: "id" }
    );

  if (profileError) {
  console.error("ERREUR CREATION PROFIL :", {
    message: profileError.message,
    code: profileError.code,
    details: profileError.details,
    hint: profileError.hint,
  });

  await supabase.auth.signOut();
  return redirectTo(request, "/connexion?erreur=profil");
}

  return redirectTo(request, "/espace");
}
