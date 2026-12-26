
import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

async function signInWithDiscord() {
  "use server";

  const supabase = await createClient();
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") || headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") || "https";

  if (!host) redirect("/connexion?erreur=discord");

  const origin = "https://celebrated-delight-production-823d4f32.up.railway.app";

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

  return (
    <main className="login-shell">
      <div className="login-card">
        <Link className="brand" href="/">
          <span className="brand-icon">S</span>
          <span>STEV <small>LILLE · GALAX RP</small></span>
        </Link>

        <span className="kicker green">ACCÈS SÉCURISÉ</span>
        <h1>Connexion</h1>
        <p>Accès réservé aux Agents et à la Direction.</p>

        {params.erreur && (
          <p className="error">
            La connexion Discord a échoué. Réessaie.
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
