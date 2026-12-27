
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const recruitment = "https://docs.google.com/forms/d/e/1FAIpQLSf-knLH6xRs8tMf66JZIITmLkJKHBjIGe4MkEje4fuGfqHELA/viewform?usp=dialog";

export default async function Home() {
  const supabase = await createClient();

  const { data: posts } = await supabase
    .from("posts")
    .select("id,title,body,created_at,image_urls")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(3);

  return (
    <main>
      <div className="notice">
        SITE FICTIF • ROLEPLAY • NON OFFICIEL — NE REPRÉSENTE PAS LA VILLE DE LILLE
      </div>

      <header className="topbar wrap">
        <Link className="brand" href="/">
          <span className="brand-icon">S</span>
          <span>STEV <small>LILLE · GALAX RP</small></span>
        </Link>

        <nav>
          <a href="#service">Le service</a>
          <a href="#actualites">Actualités</a>
          <Link href="/directions">Directions</Link>
          <a href="#contact">Nous rejoindre</a>
          <Link href="/tickets">Tickets</Link>
        </nav>

        <Link className="button button-outline" href="/connexion">
          Connexion
        </Link>
      </header>

      <section className="hero wrap">
        <div className="hero-copy">
          <span className="kicker">SERVICE TECHNIQUE DES ESPACES VERTS</span>
          <h1>Un cadre de vie<br />plus <em>vert.</em></h1>
          <p>
            Le portail du STEV Lille Galax Rôleplay : informations,
            actualités et suivi des activités du service dans notre univers RP.
          </p>
          <div className="actions">
            <Link className="button" href="/directions">Consulter les directions</Link>
            <a className="button button-light" href={recruitment} target="_blank" rel="noreferrer">
              Nous rejoindre ↗
            </a>
          </div>
          <p className="micro">Proximité · Engagement · Cadre de vie</p>
        </div>

        <div className="hero-visual">
          <div className="sun"></div>
          <div className="hill hill-a"></div>
          <div className="hill hill-b"></div>
          <div className="tree tree-a"></div>
          <div className="tree tree-b"></div>
          <div className="visual-label">LILLE<br /><b>VILLE VERTE</b></div>
        </div>
      </section>

      <section className="section wrap" id="service">
        <div className="section-heading">
          <div>
            <span className="kicker green">LE SERVICE</span>
            <h2>Nos missions au <em>quotidien</em></h2>
          </div>
          <p>
            Un service dédié à l'entretien de la ville.
          </p>
        </div>

        <div className="feature-grid">
          {["Entretien des espaces verts", "Réparation des infrastructures", "Nettoyage de la ville", "Interventions et préparation d'événements"].map((item, i) => (
            <article className="feature" key={item}>
              <span>0{i + 1}</span>
              <h3>{item}</h3>
            </article>
          ))}
        </div>
      </section>

      <section className="section pale" id="actualites">
        <div className="wrap">
          <div className="section-heading">
            <div>
              <span className="kicker green">LA VIE DU SERVICE</span>
              <h2>Actualités & <em>annonces</em></h2>
            </div>
            <p>Les dernières informations publiées par la Direction.</p>
          </div>

          <div className="news-grid">
            {posts?.length ? posts.map(post => (
              <article className="news-card" key={post.id}>
                <span className="tag">INFORMATION</span>
                <h3>{post.title}</h3>
                
<p>{post.body}</p>

{post.image_urls?.length > 0 && (
  <div className="news-gallery">
    {post.image_urls.map((url: string, index: number) => (
      <a
        key={url}
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Agrandir la photo ${index + 1}`}
      >
        <img
          src={url}
          alt={`${post.title} — photo ${index + 1}`}
          style={{
            width: "100%",
            height: "180px",
            objectFit: "cover",
            borderRadius: "10px",
          }}
        />
      </a>
    ))}
  </div>
)}

<small>{new Date(post.created_at).toLocaleDateString("fr-FR")}</small>

              </article>
            )) : (
              <article className="news-card">
                <span className="tag">BIENVENUE</span>
                <h3>Le portail du STEV ouvre ses portes</h3>
                <p>Les actualités publiées par la Direction apparaîtront ici.</p>
              </article>
            )}
          </div>
        </div>
      </section>

      <section className="section wrap">
        <div className="section-heading">
          <div>
            <span className="kicker green">ACCÈS RAPIDES</span>
            <h2>Les services <em>citoyens</em></h2>
          </div>
        </div>

        <div className="quick-grid">
          <Link href="/directions" className="quick-card">
            <span>01</span>
            <h3>Directions</h3>
            <p>Retrouvez les lieux, adresses RP et informations pratiques publiés par la Direction.</p>
            <b>Consulter →</b>
          </Link>

          <a href={recruitment} target="_blank" rel="noreferrer" className="quick-card">
            <span>02</span>
            <h3>Recrutement</h3>
            <p>Déposez votre candidature pour rejoindre le service dans le cadre du roleplay.</p>
            <b>Candidater ↗</b>
          </a>

          <Link href="/tickets" className="quick-card">
            <span>03</span>
            <h3>Tickets</h3>
            <p>Créez une demande, contactez la Direction et suivez vos conversations.</p>
            <b>Accéder aux tickets →</b>
          </Link>
        </div>
      </section>

      <footer id="contact">
        <div className="wrap footer-inner">
          <Link className="brand" href="/">
            <span className="brand-icon">S</span>
            <span>STEV <small>LILLE · GALAX RP</small></span>
          </Link>
          <p>Projet fictif non officiel, sans affiliation avec la Ville de Lille.</p>
          <Link href="/connexion">Accès réservé</Link>
        </div>
      </footer>
    </main>
  );
}
