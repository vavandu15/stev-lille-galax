
"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function checkCitizenAccess() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/connexion");

  const { data: blocked, error: blockError } = await supabase.rpc(
    "is_account_blocked"
  );

  if (blockError) {
    throw new Error("Vérification du compte impossible.");
  }

  if (blocked) {
    await supabase.auth.signOut();
    redirect("/connexion?erreur=compte_bloque");
  }

  const { data: citizen, error } = await supabase
    .from("citizen_profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !citizen) {
    throw new Error("Profil citoyen introuvable.");
  }

  return { supabase, user };
}

export async function createReport(formData: FormData) {
  const category = String(formData.get("category") ?? "");
  const description = String(formData.get("description") ?? "").trim();

  const allowedCategories = [
    "Demande d’intervention",
    "Signalement",
    "Demande d’information",
    "Autre",
  ];

  if (!allowedCategories.includes(category)) {
    throw new Error("Catégorie invalide.");
  }

  if (description.length < 10 || description.length > 3000) {
    throw new Error("La description doit contenir entre 10 et 3000 caractères.");
  }

  const { supabase, user } = await checkCitizenAccess();

  const { error } = await supabase.from("reports").insert({
    user_id: user.id,
    category,
    description,
    visibility: "public",
    status: "Nouveau",
  });

  if (error) {
    throw new Error("Impossible de créer la demande.");
  }

  revalidatePath("/espace-citoyen");
  redirect("/espace-citoyen?envoye=1");
}

export async function sendReportMessage(formData: FormData) {
  const reportId = String(formData.get("report_id") ?? "");
  const message = String(formData.get("message") ?? "").trim();

  if (!reportId || message.length < 1 || message.length > 2000) {
    throw new Error("Message invalide.");
  }

  const { supabase, user } = await checkCitizenAccess();

  // Vérifie que cette demande appartient bien au citoyen.
  const { data: report, error: reportError } = await supabase
    .from("reports")
    .select("id")
    .eq("id", reportId)
    .eq("user_id", user.id)
    .eq("visibility", "public")
    .maybeSingle();

  if (reportError || !report) {
    throw new Error("Demande introuvable ou accès refusé.");
  }

  const { error } = await supabase.from("report_messages").insert({
    report_id: report.id,
    sender_id: user.id,
    message,
  });

  if (error) {
    throw new Error("Impossible d'envoyer le message.");
  }

  revalidatePath("/espace-citoyen");
  redirect("/espace-citoyen?envoye=1");
}
