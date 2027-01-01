
import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

async function signInWithDiscord() {
  "use server";

  const supabase = await createClient();
  const headerList = await headers();
  const host =
    headerList.get("x-forwarded-host") || headerList.get("host");

  if (!host) redirect("/connexion?erreur=discord");

  const origin = `https://${host}`;
console.log("[LOGIN] Host reçu :", host);
console.log("[LOGIN] Redirect URI :", `${origin}/auth/callback`);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "discord",
    options: {
      redirectTo: `${origin}/auth/callback`,
      scopes: "identify guilds.members.read",
    },
  });

  if (error || !data.url) {
    redirect("/connexion?erreur=discord");
  }

  redirect(data.url);
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const params = await searchParams;

  const errorMessages: Record<string, string> = {
    discord: "La connexion Discord a échoué. Réessaie.",
    acces_refuse: "Ton accès n'a pas pu être autorisé.",
    configuration: "Erreur de configuration du serveur.",
    profil: "Impossible de créer ton profil.",
    bloque: "Ton compte est actuellement bloqué.",
  };

  return (
    <main className="login-shell">
      <div className="login-card">
        <Link className="brand" href="/">
          <span className="brand-icon">S</span>
          <span>
            STEV <small>LILLE · GALAX RP</small>
          </span>
        </Link>

        <span className="kicker green">ACCÈS SÉCURISÉ</span>
        <h1>Connexion</h1>

        <p>
          Connecte-toi avec Discord pour accéder à ton espace
          citoyen ou professionnel.
        </p>

        {params.erreur && (
          <p className="error">
            {errorMessages[params.erreur] ||
              "Une erreur est survenue pendant la connexion."}
          </p>
        )}

        <form action={signInWithDiscord} className="form">
          <button className="button" type="submit">
            Se connecter avec Discord
          </button>
        </form>

        <Link href="/" className="back">
          ← Retour au site public
        </Link>
      </div>
    </main>
  );
}
