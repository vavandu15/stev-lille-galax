
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { publishDirection, publishPost } from "./actions";
import SignOut from "./signout";

export default async function StaffArea() {
  const { supabase, user, profile } = await getCurrentProfile();

  if (!user) redirect("/connexion");

  if (!profile) {
    return (
      <main className="page-shell">
        <div className="login-card">
          <h1>Compte non configuré</h1>
          <p>Ton compte existe, mais aucun rôle STEV ne lui est attribué.</p>
          <SignOut />
          <Link href="/">Retour à l'accueil</Link>
        </div>
      </main>
    );
  }

  const isDirection = profile.role === "direction";

  const { data: directions } = isDirection
    ? await supabase
        .from("directions")
        .select("id,title,created_at")
        .order("created_at", { ascending: false })
        .limit(8)
    : { data: [] };

  // Seule la Direction récupère les demandes.
  // Les règles RLS Supabase restent la protection principale.
  const { data: reports } = isDirection
    ? await supabase
        .from("reports")
        .select("id,category,description,status,visibility,created_at")
        .order("created_at", { ascending: false })
        .limit(50)
    : { data: [] };

  const internalReports =
    reports?.filter((report) => report.visibility === "internal") ?? [];

  const publicReports =
    reports?.filter((report) => report.visibility !== "internal") ?? [];

  let interventionQuery = supabase
    .from("interventions")
    .select("id,title,description,status,scheduled_at")
    .order("scheduled_at", { ascending: true })
    .limit(12);

  if (!isDirection) {
    interventionQuery = interventionQuery.eq("assigned_to", user.id);
  }

  const { data: interventions } = await interventionQuery;

  return (
    <main className="page-shell staff-shell">
      <header className="topbar wrap staff-topbar">
        <Link className="brand" href="/">
          <span className="brand-icon">S</span>
          <span>
            STEV <small>ESPACE PROFESSIONNEL</small>
          </span>
        </Link>

        <div className="userbar">
          <span>
            {profile.display_name || user.email} ·{" "}
            {isDirection ? "Direction" : "Agent"}
          </span>
          <SignOut />
        </div>
      </header>

      <div className="staff-layout">
        <aside className="staff-sidebar">
          <div className="sidebar-heading">NAVIGATION</div>

          <nav>
            <a href="#dashboard">⌂ Tableau de bord</a>
            <a href="#interventions">▤ Interventions</a>
            <a href="#interventions">▦ Planning</a>
            <a href="/directions">⌖ Directions</a>

            {isDirection && (
              <>
                <a href="#internal-reports">▧ Demandes internes</a>
                <a href="#public-reports">▧ Demandes publiques</a>
                <a href="#publications">✎ Publications</a>
              </>
            )}

            <Link href="/">↗ Site public</Link>
          </nav>

          <div className="sidebar-footer">
            STEV LILLE GALAX RP
            <small>
              {isDirection ? "Espace Direction" : "Espace Agent"}
            </small>
          </div>
        </aside>

        <details className="mobile-staff-menu">
          <summary>☰ Menu de navigation</summary>
          <nav>
            <a href="#dashboard">Tableau de bord</a>
            <a href="#interventions">Interventions</a>
            <a href="#interventions">Planning</a>
            <a href="/directions">Directions</a>

            {isDirection && (
              <>
                <a href="#internal-reports">Demandes internes</a>
                <a href="#public-reports">Demandes publiques</a>
                <a href="#publications">Publications</a>
              </>
            )}

            <Link href="/">Site public</Link>
          </nav>
        </details>

        <section className="staff-content" id="dashboard">
          <span className="kicker green">
            ESPACE {isDirection ? "DIRECTION" : "AGENTS"}
          </span>

          <h1>
            Tableau de <em>bord</em>
          </h1>

          <p className="lead">
            Bienvenue dans l'espace professionnel du STEV Lille Galax RP.
          </p>

          {isDirection && (
            <>
              <div id="internal-reports" className="section-heading compact">
                <h2>Demandes internes</h2>
                <p>
                  Espace confidentiel réservé exclusivement à la Direction.
                </p>
              </div>

              <div className="table-list">
                {internalReports.length ? (
                  internalReports.map((report) => (
                    <article key={report.id}>
                      <b>{report.category || "Demande interne"}</b>
                      <p>{report.description}</p>
                      <small>
                        {report.status || "Nouveau"} ·{" "}
                        {new Date(report.created_at).toLocaleString("fr-FR")}
                      </small>
                    </article>
                  ))
                ) : (
                  <p className="empty-state">
                    Aucune demande interne enregistrée.
                  </p>
                )}
              </div>

              <div id="public-reports" className="section-heading compact">
                <h2>Demandes publiques</h2>
                <p>
                  Demandes citoyennes accessibles à la Direction et aux Agents.
                </p>
              </div>

              <div className="table-list">
                {publicReports.length ? (
                  publicReports.map((report) => (
                    <article key={report.id}>
                      <b>{report.category || "Demande citoyenne"}</b>
                      <p>{report.description}</p>
                      <small>
                        {report.status || "Nouveau"} ·{" "}
                        {new Date(report.created_at).toLocaleString("fr-FR")}
                      </small>
                    </article>
                  ))
                ) : (
                  <p className="empty-state">
                    Aucune demande publique enregistrée.
                  </p>
                )}
              </div>

              <div id="publications" className="section-heading compact">
                <h2>Publier une direction</h2>
                <p>Ajouter des lieux et des photos visibles des citoyens.</p>
              </div>

              <form
                action={publishDirection}
                className="form panel"
                encType="multipart/form-data"
              >
                <label>
                  Titre du lieu
                  <input name="title" required maxLength={100} />
                </label>

                <label>
                  Adresse ou repère RP
                  <input name="address" maxLength={180} />
                </label>

                <label>
                  Description
                  <textarea name="description" required rows={3} />
                </label>

                <label>
                  Photo (JPG, PNG ou WEBP — 8 Mo maximum)
                  <input
                    name="photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                  />
                </label>

                <button className="button" type="submit">
                  Publier la direction
                </button>
              </form>

              <div className="section-heading compact">
                <h2>Publier une actualité</h2>
              </div>

              <form action={publishPost} className="form panel">
                <label>
                  Titre
                  <input name="title" required maxLength={120} />
                </label>

                <label>
                  Texte
                  <textarea name="body" required rows={3} />
                </label>

                <button className="button" type="submit">
                  Publier l'actualité
                </button>
              </form>

              <div className="section-heading compact">
                <h2>Directions publiées</h2>
              </div>

              <div className="table-list">
                {directions?.length ? (
                  directions.map((direction) => (
                    <article key={direction.id}>
                      <b>{direction.title}</b>
                      <small>
                        {new Date(direction.created_at).toLocaleDateString(
                          "fr-FR"
                        )}
                      </small>
                    </article>
                  ))
                ) : (
                  <p className="empty-state">
                    Aucune direction publiée.
                  </p>
                )}
              </div>
            </>
          )}

          <div id="interventions" className="section-heading compact">
            <h2>Interventions & planning</h2>
            <p>
              {isDirection
                ? "Consulter les interventions du service."
                : "Consulter les interventions qui te sont attribuées."}
            </p>
          </div>

          <div className="table-list">
            {interventions?.length ? (
              interventions.map((intervention) => (
                <article key={intervention.id}>
                  <b>{intervention.title}</b>
                  <p>{intervention.description}</p>
                  <small>
                    {intervention.status} ·{" "}
                    {intervention.scheduled_at
                      ? new Date(intervention.scheduled_at).toLocaleString(
                          "fr-FR"
                        )
                      : "Date à définir"}
                  </small>
                </article>
              ))
            ) : (
              <p className="empty-state">
                Aucune intervention planifiée pour le moment.
              </p>
            )}
          </div>

          <p className="hint">
            Les droits d'accès sont contrôlés par les règles de sécurité
            Supabase.
          </p>
        </section>
      </div>
    </main>
  );
}

