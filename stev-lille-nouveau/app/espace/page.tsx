import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { publishDirection, publishPost } from "./actions";
import SignOut from "./signout";

export default async function StaffArea() {
  const { supabase, user, profile } = await getCurrentProfile();
  if (!user) redirect("/connexion");
  if (!profile) return <main className="page-shell"><div className="login-card"><h1>Compte non configuré</h1><p>Ton compte existe, mais aucun rôle STEV ne lui est attribué. La Direction doit faire configurer le profil dans Supabase.</p><SignOut/><Link href="/">Retour à l'accueil</Link></div></main>;

  const isDirection = profile.role === "direction";
  const { data: directions } = isDirection ? await supabase.from("directions").select("id,title,created_at").order("created_at", {ascending:false}).limit(8) : {data: []};
  const { data: reports } = isDirection ? await supabase.from("reports").select("id,category,description,status,created_at").order("created_at", {ascending:false}).limit(8) : {data: []};
  const { data: interventions } = await supabase.from("interventions").select("id,title,description,status,scheduled_at").order("scheduled_at", {ascending:true}).limit(12);

  return <main className="page-shell"><header className="topbar wrap"><Link className="brand" href="/"><span className="brand-icon">S</span><span>STEV <small>ESPACE PROFESSIONNEL</small></span></Link><div className="userbar"><span>{profile.display_name || user.email} · {isDirection ? "Direction" : "Agent"}</span><SignOut/></div></header>
    <section className="wrap page-content"><span className="kicker green">ESPACE {isDirection ? "DIRECTION" : "AGENTS"}</span><h1>Tableau de <em>bord</em></h1><p className="lead">Bienvenue dans l'espace professionnel du STEV Lille Galax RP.</p>
      {isDirection && <><div className="section-heading compact"><h2>Publier une direction</h2><p>Seule la Direction peut ajouter des lieux et des photos visibles des citoyens.</p></div><form action={publishDirection} className="form panel" encType="multipart/form-data"><label>Titre du lieu<input name="title" required maxLength={100}/></label><label>Adresse ou repère RP<input name="address" maxLength={180}/></label><label>Description<textarea name="description" required rows={3}/></label><label>Photo (JPG, PNG ou WEBP — 8 Mo maximum)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"/></label><button className="button" type="submit">Publier la direction</button></form>
      <div className="section-heading compact"><h2>Publier une actualité</h2></div><form action={publishPost} className="form panel"><label>Titre<input name="title" required maxLength={120}/></label><label>Texte<textarea name="body" required rows={3}/></label><button className="button" type="submit">Publier l'actualité</button></form>
      <div className="section-heading compact"><h2>Dernières demandes citoyennes</h2></div><div className="table-list">{reports?.length ? reports.map(r=><article key={r.id}><b>{r.category}</b><p>{r.description}</p><small>{r.status}</small></article>) : <p className="empty-state">Aucun signalement enregistré.</p>}</div>
      <div className="section-heading compact"><h2>Directions publiées</h2></div><div className="table-list">{directions?.map(d=><article key={d.id}><b>{d.title}</b><small>{new Date(d.created_at).toLocaleDateString("fr-FR")}</small></article>)}</div></>}
      <div className="section-heading compact"><h2>Interventions & planning</h2><p>Les interventions attribuées au service apparaîtront ici.</p></div><div className="table-list">{interventions?.length ? interventions.map(i=><article key={i.id}><b>{i.title}</b><p>{i.description}</p><small>{i.status} · {i.scheduled_at ? new Date(i.scheduled_at).toLocaleString("fr-FR") : "Date à définir"}</small></article>) : <p className="empty-state">Aucune intervention planifiée pour le moment.</p>}</div>
      <p className="hint">Les droits d'accès sont contrôlés par les règles de sécurité Supabase, pas uniquement par l'affichage des pages.</p>
    </section></main>;
}