
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createReport } from "@/app/espace-citoyen/actions";

export default async function ReportPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Connexion Discord obligatoire
  if (!user) {
    redirect("/connexion?redirectTo=/signaler");
  }

  // Vérifier que le compte est bien un citoyen
  const { data: citizen } = await supabase
    .from("citizen_profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (!citizen) {
    redirect("/espace-citoyen");
  }

  return (
    <main className="page-shell">
      <header className="topbar wrap">
        <Link className="brand" href="/">
          <span className="brand-icon">S</span>
          <span>
            STEV <small>LILLE · GALAX RP</small>
          </span>
        </Link>
        <Link href="/">Accueil</Link>
      </header>

      <section className="wrap page-content narrow">
        <span className="kicker green">ESPACE CITOYENS</span>

        <h1>
          Créer un <em>ticket</em>
        </h1>

        <p className="lead">
          Connecté à ton compte Discord, tu peux contacter la Direction
          ou signaler un problème dans l'univers roleplay du STEV.
        </p>

        <form action={createReport} className="form panel">
          <label>
            Catégorie

            <select name="visibility" required defaultValue="">
              <option value="">Choisir une catégorie</option>

              <option value="internal">
                interne (incidents avec un employé, contactes privées,
                questions etc... -&gt; pour la direction)
              </option>

              <option value="public">
                public (demande d'intervention, signaler un problème en
                ville -&gt; informer les employés)
              </option>
            </select>
          </label>

          <label>
            Description
            <textarea
              name="description"
              rows={6}
              required
              minLength={10}
              maxLength={3000}
            />
          </label>

          <p className="hint">
            Les tickets internes sont réservés à la Direction et à leur
            auteur. Les tickets publics peuvent également être consultés
            par les Agents.
          </p>

          <button className="button" type="submit">
            Envoyer le ticket
          </button>
        </form>
      </section>
    </main>
  );
}
