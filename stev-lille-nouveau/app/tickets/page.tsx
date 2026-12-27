
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function TicketsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Connexion Discord obligatoire.
  if (!user) {
    redirect("/connexion?redirectTo=/tickets");
  }

  // Vérification du blocage du compte.
  const { data: blocked, error: blockError } =
    await supabase.rpc("is_account_blocked");

  if (blockError) {
    return (
      <main className="container">
        <h1>Tickets</h1>
        <p>Impossible de vérifier les autorisations du compte.</p>
      </main>
    );
  }

  if (blocked) {
    await supabase.auth.signOut();
    redirect("/connexion?erreur=compte_bloque");
  }

  // Vérifier si l'utilisateur est citoyen.
  const { data: citizen } = await supabase
    .from("citizen_profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (citizen) {
    redirect("/espace-citoyen");
  }

  // Vérifier si l'utilisateur est membre du personnel.
  const { data: staff } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (staff?.role === "direction" || staff?.role === "agent") {
    redirect("/espace");
  }

  return (
    <main className="container">
      <section className="panel">
        <h1>Accès aux tickets</h1>
        <p>
          Ton profil n'est pas encore configuré.
          Déconnecte-toi puis reconnecte-toi avec Discord.
        </p>
        <a className="button" href="/connexion">
          Retour à la connexion
        </a>
      </section>
    </main>
  );
}
