import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";

export default async function DirectionsPage() {
  const supabase = await createClient();
  const { data: places } = await supabase.from("directions").select("id,title,description,address,image_url,created_at")
    .eq("published", true).order("created_at", { ascending: false });
  const { profile } = await getCurrentProfile();
  return <main className="page-shell">
    <header className="topbar wrap"><Link className="brand" href="/"><span className="brand-icon">S</span><span>STEV <small>LILLE · GALAX RP</small></span></Link><nav><Link href="/">Accueil</Link><Link href="/connexion">Connexion</Link></nav></header>
    <section className="wrap page-content"><span className="kicker green">ESPACE CITOYENS</span><h1>Nos <em>directions</em></h1><p className="lead">Retrouvez les lieux et informations pratiques communiqués officiellement par la Direction du STEV.</p>
      {profile?.role === "direction" && <p className="admin-note">Vous êtes connecté en Direction : la gestion des publications et des photos est disponible dans votre espace.</p>}
      <div className="direction-grid">{places?.length ? places.map(place=><article className="direction-card" key={place.id}>{place.image_url ? <img src={place.image_url} alt="" /> : <div className="image-placeholder">STEV · INFORMATION</div>}<div className="direction-body"><h2>{place.title}</h2>{place.address && <p className="address">⌖ {place.address}</p>}<p>{place.description}</p></div></article>) : <div className="empty-state"><h2>Aucune direction publiée pour le moment</h2><p>Les informations et photos apparaîtront ici lorsqu'elles seront publiées par la Direction.</p></div>}</div>
    </section>
  </main>;
}