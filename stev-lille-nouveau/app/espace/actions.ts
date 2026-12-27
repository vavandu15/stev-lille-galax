
"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";

const REPORT_STATUSES = [
  "Nouveau",
  "En cours",
  "En attente",
  "Traité",
  "Fermé",
  "Réouvert",
] as const;

async function logActivity(
  supabase: any,
  actorId: string,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown> = {}
) {
  const { error } = await supabase.from("activity_logs").insert({
    actor_id: actorId,
    action,
    target_type: targetType,
    target_id: targetId,
    details,
  });

  if (error) {
    throw new Error("Impossible d'enregistrer l'action dans le journal : " + error.message);
  }
}

export async function publishDirection(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const file = formData.get("photo");

  if (!title || !description) {
    throw new Error("Titre et description obligatoires.");
  }

  let image_url: string | null = null;

  if (file instanceof File && file.size > 0) {
    if (file.size > 8 * 1024 * 1024) {
      throw new Error("Photo limitée à 8 Mo.");
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Format accepté : JPG, PNG ou WEBP.");
    }

    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : "jpg";

    const path = `${user!.id}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("directions")
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) throw new Error(uploadError.message);

    const { data } = supabase.storage.from("directions").getPublicUrl(path);
    image_url = data.publicUrl;
  }

  const { error } = await supabase.from("directions").insert({
    title,
    description,
    address: address || null,
    image_url,
    published: true,
    created_by: user!.id,
  });

  if (error) throw new Error(error.message);

  revalidatePath("/directions");
  revalidatePath("/espace");
}

export async function publishPost(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "").trim();

  if (!title || !body) {
    throw new Error("Titre et texte obligatoires.");
  }

  const { error } = await supabase.from("posts").insert({
    title,
    body,
    published: true,
    created_by: user!.id,
  });

  if (error) throw new Error(error.message);

  revalidatePath("/");
  revalidatePath("/espace");
}

// Répondre à un ticket
export async function replyToReport(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const reportId = String(formData.get("report_id") || "").trim();
  const message = String(formData.get("message") || "").trim();

  if (!reportId || !message) {
    throw new Error("Ticket et message obligatoires.");
  }

  if (message.length > 5000) {
    throw new Error("Le message est trop long.");
  }

  const { data: report, error: reportError } = await supabase
    .from("reports")
    .select("id, visibility, user_id")
    .eq("id", reportId)
    .single();

  if (reportError || !report) {
    throw new Error("Ticket introuvable.");
  }

  const { error } = await supabase.from("report_messages").insert({
    report_id: reportId,
    sender_id: user!.id,
    message,
  });

  if (error) throw new Error(error.message);

  await logActivity(
    supabase,
    user!.id,
    "report_message_sent",
    "report",
    reportId,
    { visibility: report.visibility }
  );

  revalidatePath("/espace");
  revalidatePath("/espace-citoyen");
}

// Modifier le statut d'un ticket
export async function updateReportStatus(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const reportId = String(formData.get("report_id") || "").trim();
  const status = String(formData.get("status") || "").trim();

  if (!reportId || !REPORT_STATUSES.includes(status as typeof REPORT_STATUSES[number])) {
    throw new Error("Ticket ou statut invalide.");
  }

  const { data: report, error: fetchError } = await supabase
    .from("reports")
    .select("id, status")
    .eq("id", reportId)
    .single();

  if (fetchError || !report) {
    throw new Error("Ticket introuvable.");
  }

  const updateData: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };

  if (status === "Fermé" || status === "Traité") {
    updateData.closed_at = new Date().toISOString();
  } else {
    updateData.closed_at = null;
  }

  const { error } = await supabase
    .from("reports")
    .update(updateData)
    .eq("id", reportId);

  if (error) throw new Error(error.message);

  await logActivity(
    supabase,
    user!.id,
    "report_status_changed",
    "report",
    reportId,
    {
      previous_status: report.status,
      new_status: status,
    }
  );

  revalidatePath("/espace");
  revalidatePath("/espace-citoyen");
}

// Attribuer un ticket à un Agent
export async function assignReport(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const reportId = String(formData.get("report_id") || "").trim();
  const agentId = String(formData.get("agent_id") || "").trim();

  if (!reportId || !agentId) {
    throw new Error("Ticket et Agent obligatoires.");
  }

  const { data: report, error: reportError } = await supabase
    .from("reports")
    .select("id, assigned_to")
    .eq("id", reportId)
    .single();

  if (reportError || !report) {
    throw new Error("Ticket introuvable.");
  }

  const { data: agent, error: agentError } = await supabase
    .from("profiles")
    .select("id, role, display_name")
    .eq("id", agentId)
    .single();

  if (agentError || !agent || agent.role !== "agent") {
    throw new Error("Cet utilisateur n'est pas un Agent valide.");
  }

  const { error } = await supabase
    .from("reports")
    .update({
      assigned_to: agentId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", reportId);

  if (error) throw new Error(error.message);

  await logActivity(
    supabase,
    user!.id,
    "report_assigned",
    "report",
    reportId,
    {
      previous_agent: report.assigned_to,
      new_agent: agentId,
      agent_name: agent.display_name,
    }
  );

  revalidatePath("/espace");
}

// Supprimer un ticket : Direction uniquement
export async function deleteReport(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const reportId = String(formData.get("report_id") || "").trim();

  if (!reportId) {
    throw new Error("Identifiant du ticket manquant.");
  }

  const { data: report, error: fetchError } = await supabase
    .from("reports")
    .select("id, category, description, visibility, status, user_id")
    .eq("id", reportId)
    .single();

  if (fetchError || !report) {
    throw new Error("Ticket introuvable.");
  }

  const { error: deleteError } = await supabase
    .from("reports")
    .delete()
    .eq("id", reportId);

  if (deleteError) {
    throw new Error("Suppression impossible : " + deleteError.message);
  }

  await logActivity(
    supabase,
    user!.id,
    "report_deleted",
    "report",
    reportId,
    {
      category: report.category,
      visibility: report.visibility,
      status: report.status,
      user_id: report.user_id,
      description: report.description.slice(0, 500),
    }
  );

  revalidatePath("/espace");
  revalidatePath("/espace-citoyen");
}

// Ancienne fonction conservée
export async function createReport(formData: FormData) {
  const supabase = await import("@/lib/supabase/server").then(
    (m) => m.createClient()
  );

  const category = String(formData.get("category") || "").trim();
  const description = String(formData.get("description") || "").trim();

  if (!category || !description) {
    throw new Error("Catégorie et description obligatoires.");
  }

  const { error } = await supabase.from("reports").insert({
    category,
    description,
  });

  if (error) throw new Error(error.message);

  revalidatePath("/signaler");
}
