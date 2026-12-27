import { Client, GatewayIntentBits } from "discord.js";
import { createClient } from "@supabase/supabase-js";

const required = [
  "DISCORD_BOT_TOKEN",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY"
];

for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Variable Railway manquante : ${name}`);
  }
}

const discord = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

const SITE_URL =
  process.env.SITE_URL || "https://stev-lille-galax.up.railway.app";

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function getNotificationText(notification) {
  const payload = notification.payload || {};
  const reportId = payload.report_id;

  let report = null;
  let replyMessage = null;

  if (reportId && notification.event_type !== "report_deleted") {
    const { data, error } = await supabase
      .from("reports")
      .select("id, category, status")
      .eq("id", reportId)
      .maybeSingle();

    if (error) throw error;
    report = data;
  }

  if (notification.event_type === "report_reply" && reportId) {
    let query = supabase
      .from("report_messages")
      .select("message")
      .eq("report_id", reportId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1);

    if (payload.message_id) {
      query = supabase
        .from("report_messages")
        .select("message")
        .eq("id", payload.message_id)
        .is("deleted_at", null)
        .limit(1);
    }

    const { data, error } = await query;
    if (error) throw error;
    replyMessage = data?.[0]?.message || payload.message || null;
  }

  const category =
    report?.category || payload.category || "votre demande";

  const lines = [
    "🌿 **STEV Lille Galax — Notification**",
    ""
  ];

  if (notification.event_type === "report_reply") {
    lines.push("La Direction a répondu à votre ticket.");
    lines.push(`Catégorie : ${category}`);
    if (replyMessage) {
      lines.push("");
      lines.push(`Réponse : ${String(replyMessage).slice(0, 1200)}`);
    }
  } else if (notification.event_type === "report_treated") {
    lines.push("Votre ticket a été marqué comme traité.");
    lines.push(`Catégorie : ${category}`);
  } else if (notification.event_type === "report_reopened") {
    lines.push("Votre ticket a été rouvert.");
    lines.push(`Catégorie : ${category}`);
  } else if (notification.event_type === "report_deleted") {
    lines.push("Votre ticket a été supprimé par la Direction.");
    lines.push(`Catégorie : ${category}`);
  } else {
    lines.push("Vous avez une nouvelle notification concernant votre ticket.");
  }

  lines.push("");
  lines.push(`Consulter votre espace : ${SITE_URL}/espace`);

  return lines.join("\n");
}

async function processNotification(notification) {
  try {
    if (!notification.user_id) {
      throw new Error("Cette notification ne possède pas de user_id.");
    }

    const { data: profile, error: profileError } = await supabase
      .from("citizen_profiles")
      .select("discord_user_id")
      .eq("id", notification.user_id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile?.discord_user_id) {
      throw new Error("Aucun compte Discord associé à ce citoyen.");
    }

    const user = await discord.users.fetch(profile.discord_user_id);
    const message = await getNotificationText(notification);

    await user.send(message);

    const { error: updateError } = await supabase
      .from("discord_notification_queue")
      .update({
        status: "sent",
        last_error: null,
        processed_at: new Date().toISOString()
      })
      .eq("id", notification.id);

    if (updateError) throw updateError;

    console.log(`Notification ${notification.id} envoyée.`);
  } catch (error) {
    const message = String(error?.message || error).slice(0, 1000);
    const finalAttempt = Number(notification.attempts || 0) >= 5;

    const { error: updateError } = await supabase
      .from("discord_notification_queue")
      .update({
        status: finalAttempt ? "failed" : "pending",
        last_error: message,
        processed_at: finalAttempt ? new Date().toISOString() : null
      })
      .eq("id", notification.id);

    if (updateError) {
      console.error("Impossible de mettre à jour la notification :", updateError);
    }

    console.error(`Échec notification ${notification.id} : ${message}`);
  }
}

async function worker() {
  console.log("Worker de notifications STEV démarré.");

  while (true) {
    try {
      const { data, error } = await supabase.rpc(
        "claim_discord_notifications",
        { p_limit: 10 }
      );

      if (error) throw error;

      for (const notification of data || []) {
        await processNotification(notification);
      }
    } catch (error) {
      console.error("Erreur du worker :", error);
    }

    await sleep(10000);
  }
}

discord.once("ready", () => {
  console.log(`Bot connecté : ${discord.user.tag}`);
  worker();
});

discord.login(process.env.DISCORD_BOT_TOKEN);
