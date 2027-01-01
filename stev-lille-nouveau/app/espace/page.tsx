import { createIntervention } from "./actions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";

import {
  publishDirection,
  publishPost,
  updatePost,
  deletePost,
  replyToReport,
  updateReportStatus,
  deleteReport,
  createSession,
  joinSession,
} from "./actions";
  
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
  const canCreateSessions = profile.can_create_sessions === true;
  <p>DEBUG : rôle = {profile.role} | création = {String(profile.can_create_sessions)}</p>
    const { data: posts } = isDirection
    ? await supabase
        .from("posts")
        .select("id,title,body,image_urls,created_at")
        .order("created_at", { ascending: false })
        .limit(50)
    : { data: [] };

  const { data: directions } = isDirection
    ? await supabase
        .from("directions")
        .select("id,title,created_at")
        .order("created_at", { ascending: false })
        .limit(8)
    : { data: [] };

  const { data: reports } = isDirection
    ? await supabase
        .from("reports")
        .select(
          "id,category,description,status,visibility,created_at,user_id,assigned_to"
        )
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

  const internalReports =
    reports?.filter((r) => r.visibility === "internal") ?? [];

  const publicReports =
    reports?.filter((r) => r.visibility !== "internal") ?? [];

  const activeReports = reports?.filter(
    (r) => r.status !== "Traité" && r.status !== "Fermé"
  ) ?? [];

  const treatedReports = reports?.filter(
    (r) => r.status === "Traité" || r.status === "Fermé"
  ) ?? [];

  const reportIds = reports?.map((r) => r.id) ?? [];

  const { data: messages } =
    isDirection && reportIds.length
      ? await supabase
          .from("report_messages")
          .select("id,report_id,sender_id,message,created_at,deleted_at")
          .in("report_id", reportIds)
          .order("created_at", { ascending: true })
      : { data: [] };

  const senderIds = [...new Set(
    (messages ?? []).map((m) => m.sender_id)
  )];

  const { data: staffProfiles } =
    isDirection && senderIds.length
      ? await supabase
          .from("profiles")
          .select("id,display_name,role")
          .in("id", senderIds)
      : { data: [] };

  const { data: citizenProfiles } =
    isDirection && senderIds.length
      ? await supabase
          .from("citizen_profiles")
          .select("id,display_name")
          .in("id", senderIds)
      : { data: [] };

  const senderName = (id: string) => {
    const staff = staffProfiles?.find((p) => p.id === id);
    if (staff) {
      return `${staff.display_name || "Personnel"} (${staff.role})`;
    }

    const citizen = citizenProfiles?.find((p) => p.id === id);
    return citizen?.display_name || "Citoyen";
  };

  let interventionQuery = supabase
  .from("interventions")
  .select("id,title,description,status,scheduled_at")
  .order("scheduled_at", { ascending: true })
  .limit(12);

if (!isDirection) {
  interventionQuery = interventionQuery.eq("assigned_to", user.id);
}

const { data: interventions } = await interventionQuery;

const { data: sessions } = await supabase
  .from("sessions")
  .select("id,title,scheduled_at,ends_at,meeting_location,missions,organizer_id,organizer_discord_username")
  .order("scheduled_at", { ascending: true });
  const { data: sessionParticipants } = isDirection
  ? await supabase
      .from("session_participants")
      .select("session_id,discord_username,joined_at")
      .order("joined_at", { ascending: true })
  : { data: [] };

  const renderReport = (report: NonNullable<typeof reports>[number]) => {
    const reportMessages =
      messages?.filter((m) => m.report_id === report.id) ?? [];

    return (
      <article
        key={report.id}
        className="panel"
        style={{ marginBottom: "18px", padding: "20px" }}
      >
        <div className="section-heading compact">
          <h3>{report.category || "Demande citoyenne"}</h3>
          <p>
            {report.visibility === "internal"
              ? "Ticket interne — Direction uniquement"
              : "Ticket public"}
          </p>
        </div>

        <p>{report.description}</p>

        <small>
          Statut : <b>{report.status || "Nouveau"}</b> ·{" "}
          {new Date(report.created_at).toLocaleString("fr-FR")}
        </small>

        <div style={{ marginTop: "20px" }}>
          <h4>Conversation</h4>

          {reportMessages.length ? (
            <div className="table-list">
              {reportMessages.map((message) => (
                <div
                  key={message.id}
                  style={{
                    padding: "12px",
                    marginBottom: "8px",
                    borderRadius: "10px",
                    background: "#f1f5f0",
                  }}
                >
                  <b>{senderName(message.sender_id)}</b>
                  <small style={{ display: "block" }}>
                    {new Date(message.created_at).toLocaleString("fr-FR")}
                  </small>

                  {message.deleted_at ? (
                    <p><i>Message supprimé par la Direction.</i></p>
                  ) : (
                    <p style={{ whiteSpace: "pre-wrap" }}>
                      {message.message}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-state">Aucun message pour le moment.</p>
          )}

          <form action={replyToReport} className="form">
            <input type="hidden" name="report_id" value={report.id} />
            <label>
              Répondre au membre
              <textarea
                name="message"
                required
                maxLength={5000}
                rows={3}
                placeholder="Écris ta réponse..."
              />
            </label>
            <button className="button" type="submit">
              Envoyer la réponse
            </button>
          </form>

          <form action={updateReportStatus} className="form">
            <input type="hidden" name="report_id" value={report.id} />
            <label>
              Modifier le statut
              <select
                name="status"
                defaultValue={report.status || "Nouveau"}
              >
                <option value="Nouveau">Nouveau</option>
                <option value="En cours">En cours</option>
                <option value="En attente">En attente</option>
                <option value="Traité">Traité</option>
                <option value="Fermé">Fermé</option>
                <option value="Réouvert">Réouvert</option>
              </select>
            </label>
            <button className="button" type="submit">
              Enregistrer le statut
            </button>
          </form>

          <details style={{ marginTop: "15px" }}>
            <summary style={{ cursor: "pointer", color: "#a12626" }}>
              Supprimer définitivement ce ticket
            </summary>

            <form action={deleteReport} className="form">
              <input type="hidden" name="report_id" value={report.id} />
              <label>
                Tape SUPPRIMER pour confirmer
                <input name="confirmation" required />
              </label>
              <button
                className="button"
                type="submit"
                style={{ background: "#a12626" }}
              >
                Confirmer la suppression
              </button>
            </form>
          </details>
        </div>
      </article>
    );
  };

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
            <a href="#sessions">▣ Sessions</a>
            <a href="/directions">⌖ Directions</a>
            {isDirection && (
              <>
                <a href="#active-reports">▧ Tickets actifs</a>
                <a href="#internal-reports">▧ Demandes internes</a>
                <a href="#public-reports">▧ Demandes publiques</a>
                <a href="#treated-reports">▧ Tickets traités</a>
                <a href="#publications">✎ Publications</a>
              </>
            )}
            <Link href="/">↗ Site public</Link>
          </nav>

          <div className="sidebar-footer">
            STEV LILLE GALAX RP
            <small>{isDirection ? "Espace Direction" : "Espace Agent"}</small>
          </div>
        </aside>

        <details className="mobile-staff-menu">
          <summary>☰ Menu de navigation</summary>
          <nav>
            <a href="#dashboard">Tableau de bord</a>
          <a href="#interventions">Interventions</a>
          <a href="#sessions">Sessions</a>
          <a href="/directions">Directions</a>
            {isDirection && (
              <>
                <a href="#active-reports">Tickets actifs</a>
                <a href="#internal-reports">Demandes internes</a>
                <a href="#public-reports">Demandes publiques</a>
                <a href="#treated-reports">Tickets traités</a>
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

          <h1>Tableau de <em>bord</em></h1>

          <p className="lead">
            Bienvenue dans l'espace professionnel du STEV Lille Galax RP.
          </p>

          {isDirection && (
            <>
              <div id="active-reports" className="section-heading compact">
                <h2>Tickets actifs ({activeReports.length})</h2>
                <p>Demandes nécessitant encore un suivi.</p>
              </div>

              {activeReports.length ? (
                activeReports.map(renderReport)
              ) : (
                <p className="empty-state">Aucun ticket actif.</p>
              )}

              <div id="internal-reports" className="section-heading compact">
                <h2>Demandes internes</h2>
                <p>Réservées exclusivement à la Direction.</p>
              </div>

              {internalReports.length ? (
                internalReports.map(renderReport)
              ) : (
                <p className="empty-state">Aucune demande interne.</p>
              )}

              <div id="public-reports" className="section-heading compact">
                <h2>Demandes publiques</h2>
                <p>Demandes citoyennes accessibles à la Direction.</p>
              </div>

              {publicReports.length ? (
                publicReports.map(renderReport)
              ) : (
                <p className="empty-state">Aucune demande publique.</p>
              )}

              <div id="treated-reports" className="section-heading compact">
                <h2>Tickets traités et fermés ({treatedReports.length})</h2>
                <p>Historique conservé, consultable et réouvrable.</p>
              </div>

              {treatedReports.length ? (
                treatedReports.map(renderReport)
              ) : (
                <p className="empty-state">Aucun ticket traité.</p>
              )}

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

              
<form
  action={publishPost}
  className="form panel"
  encType="multipart/form-data"
>
  <label>
    Titre
    <input name="title" required maxLength={120} />
  </label>

  <label>
    Texte
    <textarea name="body" required rows={3} />
  </label>

  <label>
    Photos de l'actualité (10 maximum, 8 Mo chacune)
    <input
      name="photos"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      multiple
    />
  </label>

  <button className="button" type="submit">
    Publier l'actualité
  </button>
</form>

              <div className="section-heading compact">
  <h2>Actualités publiées ({posts?.length ?? 0})</h2>
  <p>Modifier ou supprimer les actualités du STEV.</p>
</div>

<div className="table-list">
  {posts?.length ? (
    posts.map((post) => (
      <article
        key={post.id}
        className="panel"
        style={{ padding: "18px", marginBottom: "15px" }}
      >
        <h3>{post.title}</h3>
        <p>{post.body}</p>

        {post.image_urls?.length > 0 && (
          <div className="news-gallery">
            {post.image_urls.map((url: string, index: number) => (
              <img
                key={`${post.id}-${index}`}
                src={url}
                alt={`${post.title} — photo ${index + 1}`}
                style={{
                  width: "120px",
                  height: "90px",
                  objectFit: "cover",
                  borderRadius: "8px",
                }}
              />
            ))}
          </div>
        )}

        <small>
          Publiée le{" "}
          {new Date(post.created_at).toLocaleDateString("fr-FR")}
        </small>

        <form action={updatePost} className="form">
          <input type="hidden" name="id" value={post.id} />

          <label>
            Modifier le titre
            <input
              name="title"
              defaultValue={post.title}
              required
              maxLength={120}
            />
          </label>

          <label>
            Modifier le texte
            <textarea
              name="body"
              defaultValue={post.body}
              required
              rows={3}
            />
          </label>

          <button className="button" type="submit">
            Enregistrer les modifications
          </button>
        </form>
                <form action={deletePost} className="form">
          <input type="hidden" name="id" value={post.id} />

          <label>
            Tape SUPPRIMER pour confirmer
            <input
              name="confirmation"
              required
              placeholder="SUPPRIMER"
            />
          </label>

          <button
            className="button"
            type="submit"
            style={{ background: "#a12626" }}
          >
            Supprimer cette actualité
          </button>
        </form>
      </article>
    ))
  ) : (
    <p className="empty-state">Aucune actualité publiée.</p>
  )}
</div>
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
                  <p className="empty-state">Aucune direction publiée.</p>
                )}
              </div>
            </>
          )}

          
<div id="interventions" className="section-heading compact">
  <h2>Interventions & planning</h2>
  <p>
    {isDirection
      ? "Consulter et organiser les interventions du service."
      : "Consulter les interventions qui te sont attribuées."}
  </p>
</div>

{isDirection && (
  <form action={createIntervention} className="panel">
    <h3>Créer une intervention</h3>

    <label htmlFor="intervention-title">Titre</label>
    <input
      id="intervention-title"
      name="title"
      type="text"
      required
      placeholder="Ex : Entretien d'un espace vert"
    />

    <label htmlFor="intervention-description">Description</label>
    <textarea
      id="intervention-description"
      name="description"
      required
      placeholder="Décris l'intervention à réaliser..."
    />

    <label htmlFor="intervention-date">Date prévue</label>
    <input
      id="intervention-date"
      name="scheduled_at"
      type="datetime-local"
    />

    <button type="submit">Créer l'intervention</button>
  </form>
)}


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
        <section id="sessions" className="staff-section">
          <h2>Sessions</h2>
          <p>
  DEBUG : rôle = {profile.role} |
  autorisation = {String(profile.can_create_sessions)} |
  affichage = {String(canCreateSessions)}
</p>
          {canCreateSessions && (
  <form action={createSession} className="form panel">
    <h3>Créer une session</h3>

    <label>
      Titre de la session
      <input name="title" required maxLength={120} />
    </label>

    <label>
      Date et heure de début
      <input name="scheduled_at" type="datetime-local" required />
    </label>

    <label>
      Date et heure de fin
      <input name="ends_at" type="datetime-local" required />
    </label>

    <label>
      Lieu du rendez-vous
      <input name="meeting_location" required maxLength={200} />
    </label>

    <label>
      Missions prévues
      <textarea name="missions" required rows={4} />
    </label>

    <button className="button" type="submit">
      Créer la session
    </button>
  </form>
)}
          <p className="hint">
            Consulte les sessions organisées par la Direction.
          </p>

          <div className="table-list">
            {sessions?.length ? (
              sessions.map((session) => (
  <article key={session.id}>
    <b>{session.title}</b>
    <p>{session.missions}</p>
    <small>
      Début :{" "}
      {new Date(session.scheduled_at).toLocaleString("fr-FR")}
      {" · "}Fin :{" "}
      {new Date(session.ends_at).toLocaleString("fr-FR")}
    </small>
    <p>Lieu : {session.meeting_location}</p>
    <small>
      Organisée par : {session.organizer_discord_username}
    </small>
    {isDirection && (
  <div>
    <b>Participants :</b>
    {sessionParticipants?.filter(
      (participant) => participant.session_id === session.id
    ).length ? (
      <ul>
        {sessionParticipants
          .filter((participant) => participant.session_id === session.id)
          .map((participant) => (
            <li key={participant.session_id + participant.discord_username}>
              {participant.discord_username}
              {" · Inscrit le "}
              {new Date(participant.joined_at).toLocaleString("fr-FR")}
            </li>
          ))}
      </ul>
    ) : (
      <p>Aucun participant pour le moment.</p>
    )}
  </div>
)}

    <form action={joinSession}>
      <input
        type="hidden"
        name="session_id"
        value={session.id}
      />
      <button className="button" type="submit">
        Participer à cette session
      </button>
    </form>
  </article>
))
            ) : (
              <p className="empty-state">Aucune session prévue.</p>
            )}
          </div>
        </section>
          <p className="hint">
            Les droits d'accès sont contrôlés par les règles de sécurité
            Supabase.
          </p>
        </section>
      </div>
    </main>
  );
}
