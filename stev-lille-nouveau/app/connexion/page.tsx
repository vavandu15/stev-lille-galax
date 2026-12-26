import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function signIn(formData: FormData) {
  "use server";
  const email = String(formData.get("email") || "");
  const password = String(formData.get("password") || "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/connexion?erreur=identifiants");
  redirect("/espace");
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const params = await searchParams;
  return <main className="login-shell"><div className="login-card"><Link className="brand" href="/"><span className="brand-icon">S</span><span>STEV <small>LILLE · GALAX RP</small></span></Link><span className="kicker green">ACCÈS SÉCURISÉ</span><h1>Connexion</h1><p>Réservé aux Agents et à la Direction.</p>
    {params.erreur && <p className="error">Adresse e-mail ou mot de passe incorrect.</p>}
    <form action={signIn} className="form"><label>Adresse e-mail<input name="email" type="email" autoComplete="username" required /></label><label>Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label><button className="button" type="submit">Se connecter</button></form>
    <Link href="/" className="back">← Retour au site public</Link></div></main>;
}