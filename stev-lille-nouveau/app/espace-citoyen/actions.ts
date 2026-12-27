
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
  const visibility = String(formData.get("visibility") ?? "");
  const description = String(formData.get("description") ?? "").trim();

  const allowedVisibilities = ["internal", "public"];

  if (!allowedVisibilities.includes(visibility)) {
    throw new Error("Catégorie de ticket invalide.");
  }

  if (description.length < 10 || description.length > 3000) {
    throw new Error(
      "La description doit contenir entre 10 et 3000 caractères."
    );
  }

  const { supabase, user } = await checkCitizenAccess();

  const category =
    visibility === "internal"
      ? "interne (incidents avec un employé, contactes privées, questions etc... -> pour la direction)"
      : "public (demande d'intervention, signaler un problème en ville -> informer les employés)";

  const { error } = await supabase.from("reports").insert({
    user_id: user.id,
    category,
    description,
    visibility,
    status: "Nouveau",
  });

  if (error) {
  console.error("Erreur Supabase création ticket :", {
    code: error.code,
    message: error.message,
    details: error.details,
    hint: error.hint,
  });

  throw new Error(
    `Impossible de créer le ticket : ${error.message}`
  );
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

  // Le citoyen peut répondre à ses propres tickets,
  // qu'ils soient internes ou publics.
  const { data: report, error: reportError } = await supabase
    .from("reports")
    .select("id")
    .eq("id", reportId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (reportError || !report) {
    throw new Error("Ticket introuvable ou accès refusé.");
  }

  const { error } = await supabase.from("report_messages").insert({
    report_id: report.id,
    sender_id: user.id,
    message,
  });

 if (error) {
  console.error("Erreur Supabase report_messages :", error);
  throw new Error(`Impossible d'envoyer le message : ${error.message}`);
}

  revalidatePath("/espace-citoyen");
  redirect("/espace-citoyen?envoye=1");
}
