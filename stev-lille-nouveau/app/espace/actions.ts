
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
    throw new Error("Erreur du journal d'activité : " + error.message);
  }
}

function refreshTicketPages() {
  revalidatePath("/espace");
  revalidatePath("/espace-citoyen");
  revalidatePath("/tickets");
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

  const files = formData
    .getAll("photos")
    .filter((item): item is File => item instanceof File && item.size > 0);

  if (files.length > 10) {
    throw new Error("10 photos maximum par actualité.");
  }

  const imageUrls: string[] = [];
  const uploadedPaths: string[] = [];

  try {
    for (const file of files) {
      if (file.size > 8 * 1024 * 1024) {
        throw new Error(`La photo ${file.name} dépasse 8 Mo.`);
      }

      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error(`Format non accepté pour ${file.name}.`);
      }

      const ext =
        file.type === "image/png"
          ? "png"
          : file.type === "image/webp"
            ? "webp"
            : "jpg";

      const path = `${user!.id}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("posts")
        .upload(path, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw new Error(uploadError.message);

      uploadedPaths.push(path);

      const { data } = supabase.storage.from("posts").getPublicUrl(path);

      imageUrls.push(data.publicUrl);
    }

    const { error } = await supabase.from("posts").insert({
      title,
      body,
      image_urls: imageUrls,
      published: true,
      created_by: user!.id,
    });

    if (error) throw new Error(error.message);
  } catch (error) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("posts").remove(uploadedPaths);
    }

    throw error;
  }

  revalidatePath("/");
  revalidatePath("/espace");
}
export async function updatePost(formData: FormData) {
  const { supabase } = await requireRole(["direction"]);

  const id = String(formData.get("id") || "").trim();
  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "").trim();

  if (!id || !title || !body) {
    throw new Error("Informations de l'actualité manquantes.");
  }

  const { error } = await supabase
    .from("posts")
    .update({ title, body })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/");
  revalidatePath("/espace");
}
export async function deletePost(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const id = String(formData.get("id") || "").trim();
  const confirmation = String(formData.get("confirmation") || "");

  if (!id || confirmation !== "SUPPRIMER") {
    throw new Error("Confirmation de suppression invalide.");
  }

  const { data: post, error: fetchError } = await supabase
    .from("posts")
    .select("id, title, image_urls")
    .eq("id", id)
    .single();

  if (fetchError || !post) {
    throw new Error("Actualité introuvable.");
  }

  await logActivity(
    supabase,
    user!.id,
    "post_deleted",
    "post",
    id,
    { title: post.title }
  );

  const { error: deleteError } = await supabase
    .from("posts")
    .delete()
    .eq("id", id);

  if (deleteError) {
    throw new Error(deleteError.message);
  }

  revalidatePath("/");
  revalidatePath("/espace");
}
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
    .select("id, visibility, user_id, status")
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

  refreshTicketPages();
}

export async function updateReportStatus(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const reportId = String(formData.get("report_id") || "").trim();
  const status = String(formData.get("status") || "").trim();

  if (
    !reportId ||
    !REPORT_STATUSES.includes(status as (typeof REPORT_STATUSES)[number])
  ) {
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

  const now = new Date().toISOString();

  const { error } = await supabase
    .from("reports")
    .update({
      status,
      updated_at: now,
      closed_at:
        status === "Fermé" || status === "Traité" ? now : null,
    })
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

  refreshTicketPages();
}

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

  refreshTicketPages();
}

export async function deleteReport(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const reportId = String(formData.get("report_id") || "").trim();
  const confirmation = String(formData.get("confirmation") || "");

  if (!reportId || confirmation !== "SUPPRIMER") {
    throw new Error("Confirmation de suppression invalide.");
  }

  const { data: report, error: fetchError } = await supabase
    .from("reports")
    .select("id, category, description, visibility, status, user_id")
    .eq("id", reportId)
    .single();

  if (fetchError || !report) {
    throw new Error("Ticket introuvable.");
  }

  await logActivity(
    supabase,
    user!.id,
    "report_deletion_requested",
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

  const { error: deleteError } = await supabase
    .from("reports")
    .delete()
    .eq("id", reportId);

  if (deleteError) {
    throw new Error("Suppression impossible : " + deleteError.message);
  }

  refreshTicketPages();
}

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


export async function createIntervention(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);

  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const scheduledAt = String(formData.get("scheduled_at") || "").trim();
  const assignedTo = String(formData.get("assigned_to") || "").trim();

  if (!title || !description) {
    throw new Error("Titre et description obligatoires.");
  }

  const { data, error } = await supabase
    .from("interventions")
    .insert({
      title,
      description,
      status: "Planifiée",
      scheduled_at: scheduledAt
        ? new Date(scheduledAt).toISOString()
        : null,
      assigned_to: assignedTo || null,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  await logActivity(
    supabase,
    user!.id,
    "intervention_created",
    "intervention",
    data.id,
    { title }
  );

  revalidatePath("/espace");
}
export async function createSession(formData: FormData) {
  const { supabase, user, profile } = await requireRole([
    "agent",
    "direction",
  ]);
  if (!profile) {
    throw new Error("Profil introuvable.");
  }
  if (profile.can_create_sessions !== true) {
    throw new Error("Tu n'as pas le rôle Discord autorisé.");
  }

  const title = String(formData.get("title") || "").trim();
  const scheduledAt = String(formData.get("scheduled_at") || "").trim();
  const endsAt = String(formData.get("ends_at") || "").trim();
  const meetingLocation = String(
    formData.get("meeting_location") || ""
  ).trim();
  const missions = String(formData.get("missions") || "").trim();

  if (
    !title ||
    !scheduledAt ||
    !endsAt ||
    !meetingLocation ||
    !missions
  ) {
    throw new Error("Tous les champs sont obligatoires.");
  }

  const startDate = new Date(scheduledAt);
  const endDate = new Date(endsAt);

  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    endDate <= startDate
  ) {
    throw new Error("Les dates de la session sont invalides.");
  }

  const { data: session, error } = await supabase
    .from("sessions")
    .insert({
      title,
      scheduled_at: startDate.toISOString(),
      ends_at: endDate.toISOString(),
      meeting_location: meetingLocation,
      missions,
      organizer_id: user.id,
      organizer_discord_username: profile.display_name || "Membre STEV",
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  await logActivity(
    supabase,
    user.id,
    "session_created",
    "session",
    session.id,
    { title }
  );

  revalidatePath("/espace");
}
export async function joinSession(formData: FormData) {
  const { supabase, user, profile } = await requireRole([
    "agent",
    "direction",
  ]);
  if (!profile) {
    throw new Error("Profil introuvable.");
  }
  const sessionId = String(formData.get("session_id") || "").trim();

  if (!sessionId) {
    throw new Error("Session introuvable.");
  }

  const { data: session, error: sessionError } = await supabase
    .from("sessions")
    .select("id")
    .eq("id", sessionId)
    .single();

  if (sessionError || !session) {
    throw new Error("Cette session n'existe pas.");
  }

  const { error } = await supabase
    .from("session_participants")
    .upsert(
      {
        session_id: sessionId,
        profile_id: user.id,
        discord_username: profile.display_name || "Membre STEV",
      },
      {
        onConflict: "session_id,profile_id",
        ignoreDuplicates: true,
      }
    );

  if (error) {
    throw new Error("Inscription impossible : " + error.message);
  }

  revalidatePath("/espace");
}
