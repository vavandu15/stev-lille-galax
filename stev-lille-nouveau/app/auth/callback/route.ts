
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

const GUILD_ID = "1575259577727852594";
const DIRECTION_ROLE_ID = "1577012044157288549";
const AGENT_ROLE_ID = "1575273361884319904";
const SESSION_CREATOR_ROLE_ID = "1576643878398984292";

const RAILWAY_URL =
  "https://stev-lille-galax-eoi457qeg-vavavndu15.vercel.app";

ffunction redirectTo(path: string) {
  return NextResponse.redirect(
    new URL(
      path,
      "https://stev-lille-galax-l319auxjl-vavavndu15.vercel.app"
    )
  );
}

async function rejectLogin(
  supabase: Awaited<ReturnType<typeof createClient>>,
  error: string
) {
  await supabase.auth.signOut();
  return redirectTo(`/connexion?erreur=${error}`);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (!code) {
    return redirectTo("/connexion?erreur=discord");
  }

  const supabase = await createClient();

  const { data, error } =
    await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session || !data.user) {
    return redirectTo("/connexion?erreur=discord");
  }

  const providerToken = data.session.provider_token;
  console.log("[AUTH CALLBACK] Callback atteint");
console.log("[AUTH CALLBACK] Provider token présent :", !!providerToken);
console.log("[AUTH CALLBACK] URL Vercel :", process.env.NEXT_PUBLIC_SITE_URL);

  if (!providerToken) {
    return rejectLogin(supabase, "discord");
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return rejectLogin(supabase, "configuration");
  }

  const admin = createAdminClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // 1. Vérifier l'identité Discord
  const discordUserResponse = await fetch(
    "https://discord.com/api/v10/users/@me",
    {
      headers: {
        Authorization: `Bearer ${providerToken}`,
      },
      cache: "no-store",
    }
  );

  if (!discordUserResponse.ok) {
    return rejectLogin(supabase, "discord");
  }

  const discordUser = await discordUserResponse.json();

  if (!discordUser.id) {
    return rejectLogin(supabase, "discord");
  }

  const displayName = String(
    discordUser.global_name ||
      discordUser.username ||
      "Membre Discord"
  );

  // 2. Vérifier si le compte est bloqué
  const { data: block, error: blockError } = await admin
    .from("account_blocks")
    .select("reason, expires_at")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (blockError) {
    console.error("Erreur vérification blocage :", blockError);
    return rejectLogin(supabase, "configuration");
  }

  if (
    block &&
    (!block.expires_at ||
      new Date(block.expires_at).getTime() > Date.now())
  ) {
    return rejectLogin(supabase, "bloque");
  }

  // 3. Vérifier les rôles Discord dans le serveur STEV
  let canCreateSessions = false;
  const memberResponse = await fetch(
    `https://discord.com/api/v10/users/@me/guilds/${GUILD_ID}/member`,
    {
      headers: {
        Authorization: `Bearer ${providerToken}`,
      },
      cache: "no-store",
    }
  );

  let role = "citoyen";

  if (memberResponse.ok) {
    const member = await memberResponse.json();

    const roles: string[] = Array.isArray(member.roles)
      ? member.roles.filter(
          (value: unknown): value is string =>
            typeof value === "string"
        )
      : [];

    const isDirection = roles.includes(DIRECTION_ROLE_ID);
    const isAgent = roles.includes(AGENT_ROLE_ID);
    canCreateSessions = roles.includes(SESSION_CREATOR_ROLE_ID);

    if (isDirection) {
      role = "direction";
    } else if (isAgent) {
      role = "agent";
    }
  } else if (memberResponse.status !== 404) {
    // Une erreur API autre que membre introuvable
    // ne doit pas donner automatiquement un accès citoyen.
    console.error(
      "Erreur vérification serveur Discord :",
      memberResponse.status
    );

    return rejectLogin(supabase, "discord");
  }

  // 4. Enregistrer le bon type de profil
  if (role === "citoyen") {
    // Un ancien profil professionnel ne doit pas
    // conserver ses anciens privilèges.
    const { error: deleteError } = await admin
      .from("profiles")
      .delete()
      .eq("id", data.user.id);

    if (deleteError) {
      console.error("Erreur suppression ancien profil :", deleteError);
      return rejectLogin(supabase, "profil");
    }

    const { error: citizenError } = await admin
      .from("citizen_profiles")
      .upsert(
        {
          id: data.user.id,
          discord_user_id: discordUser.id,
          display_name: displayName,
        },
        { onConflict: "id" }
      );

    if (citizenError) {
      console.error("Erreur profil citoyen :", citizenError);
      return rejectLogin(supabase, "profil");
    }

    return redirectTo("/espace-citoyen");
  }

  // Un compte professionnel ne conserve pas
  // simultanément un ancien profil citoyen.
  const { error: deleteCitizenError } = await admin
    .from("citizen_profiles")
    .delete()
    .eq("id", data.user.id);

  if (deleteCitizenError) {
    console.error("Erreur suppression profil citoyen :", deleteCitizenError);
    return rejectLogin(supabase, "profil");
  }

  const { error: profileError } = await admin
  .from("profiles")
  .upsert(
    {
      id: data.user.id,
      display_name: displayName,
      role,
      can_create_sessions: canCreateSessions,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    console.error("Erreur création profil professionnel :", profileError);
    return rejectLogin(supabase, "profil");
  }

  return redirectTo("/espace");
}
