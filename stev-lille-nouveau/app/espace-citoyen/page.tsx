
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SignOut from "./signout";
import { createReport, sendReportMessage } from "./actions";

type Props = {
  searchParams: Promise<{
    envoye?: string;
    erreur?: string;
  }>;
};

export default async function EspaceCitoyen({ searchParams }: Props) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/connexion");

  const { data: blocked, error: blockError } = await supabase.rpc(
    "is_account_blocked"
  );

  if (blockError) {
    return (
      <main className="container">
        <p>Impossible de vérifier les autorisations du compte. Réessaie plus tard.</p>
      </main>
    );
  }

  if (blocked) {
    await supabase.auth.signOut();
    redirect("/connexion?erreur=compte_bloque");
  }

  const { data: citizen } = await supabase
    .from("citizen_profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (!citizen) {
    return (
      <main className="container">
        <h1>Espace citoyen</h1>
        <p>
          Ton profil citoyen n'est pas encore configuré.
          Essaie de te reconnecter avec Discord.
        </p>
        <SignOut />
      </main>
    );
  }

  // Le citoyen consulte ses propres tickets internes et publics.
  const { data: reports, error: reportsError } = await supabase
    .from("reports")
    .select("id, category, description, status, visibility, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const reportIds = (reports ?? []).map((report) => report.id);

  const { data: messages } = reportIds.length
    ? await supabase
        .from("report_messages")
        .select("id, report_id, sender_id, message, created_at, deleted_at")
        .in("report_id", reportIds)
        .order("created_at", { ascending: true })
    : { data: [] };

  const params = await searchParams;

  return (
    <main className="container">
      <section className="section">
        <div className="section-header">
          <div>
            <p className="eyebrow">STEV Lille Galax Rôleplay</p>
            <h1>Mon espace citoyen</h1>
            <p>
              Bienvenue {citizen.display_name || "sur ton espace citoyen"}.
            </p>
          </div>
          <SignOut />
        </div>

        {params.envoye === "1" && (
          <p className="notice">Ton message a bien été envoyé.</p>
        )}

        {params.erreur && (
          <p className="notice">
            Une erreur est survenue : {params.erreur}
          </p>
        )}

        <section className="panel">
          <h2>Déposer une demande</h2>
          <p>
            Choisis le type de ticket et décris ta demande.
          </p>

          <form action={createReport} className="form">
            <label htmlFor="visibility">Catégorie du ticket</label>
            <select
              id="visibility"
              name="visibility"
              required
              defaultValue=""
            >
              <option value="" disabled>
                Choisir une catégorie
              </option>
              <option value="internal">
                interne (incidents avec un employé, contactes privées, questions etc... -&gt; pour la direction)
              </option>
              <option value="public">
                public (demande d'intervention, signaler un problème en ville -&gt; informer les employés)
              </option>
            </select>

            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              rows={5}
              minLength={10}
              maxLength={3000}
              placeholder="Explique ta demande..."
              required
            />

            <button className="button" type="submit">
              Envoyer ma demande
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>Mes demandes</h2>

          {reportsError && (
            <p>Impossible de charger tes demandes pour le moment.</p>
          )}

          {!reportsError && (!reports || reports.length === 0) && (
            <p>Tu n'as pas encore envoyé de demande.</p>
          )}

          {reports?.map((report) => {
            const reportMessages = (messages ?? []).filter(
              (message) => message.report_id === report.id
            );

            return (
              <article className="report-card" key={report.id}>
                <div className="report-heading">
                  <div>
                    <h3>{report.category}</h3>
                    <p className="muted">
                      {report.visibility === "internal"
                        ? "Ticket interne · Direction uniquement"
                        : "Ticket public · Direction et Agents"}
                    </p>
                    <p className="muted">
                      Créé le{" "}
                      {new Date(report.created_at).toLocaleString("fr-FR")}
                    </p>
                  </div>
                  <span className="status">{report.status}</span>
                </div>

                <p>{report.description}</p>

                <div className="conversation">
                  <h4>Conversation</h4>

                  {reportMessages.length === 0 && (
                    <p className="muted">Aucun message pour le moment.</p>
                  )}

                  {reportMessages.map((message) => (
                    <div className="message" key={message.id}>
                      <strong>
                        {message.deleted_at
                          ? "Message supprimé"
                          : message.sender_id === user.id
                            ? "Vous"
                            : "STEV"}
                      </strong>
                      <p>
                        {message.deleted_at
                          ? "Ce message n'est plus disponible."
                          : message.message}
                      </p>
                      <small className="muted">
                        {new Date(message.created_at).toLocaleString("fr-FR")}
                      </small>
                    </div>
                  ))}

                  <form action={sendReportMessage} className="form">
                    <input
                      type="hidden"
                      name="report_id"
                      value={report.id}
                    />
                    <label htmlFor={`message-${report.id}`}>
                      Répondre
                    </label>
                    <textarea
                      id={`message-${report.id}`}
                      name="message"
                      rows={3}
                      minLength={1}
                      maxLength={2000}
                      placeholder="Écris ton message..."
                      required
                    />
                    <button className="button button-small" type="submit">
                      Envoyer
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
        </section>
      </section>
    </main>
  );
}
