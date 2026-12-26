"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";

export async function publishDirection(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const file = formData.get("photo");
  if (!title || !description) throw new Error("Titre et description obligatoires.");
  let image_url: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > 8 * 1024 * 1024) throw new Error("Photo limitée à 8 Mo.");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Format accepté : JPG, PNG ou WEBP.");
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${user!.id}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("directions").upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) throw new Error(uploadError.message);
    const { data } = supabase.storage.from("directions").getPublicUrl(path);
    image_url = data.publicUrl;
  }
  const { error } = await supabase.from("directions").insert({ title, description, address: address || null, image_url, published: true, created_by: user!.id });
  if (error) throw new Error(error.message);
  revalidatePath("/directions");
  revalidatePath("/espace");
}

export async function publishPost(formData: FormData) {
  const { supabase, user } = await requireRole(["direction"]);
  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "").trim();
  if (!title || !body) throw new Error("Titre et texte obligatoires.");
  const { error } = await supabase.from("posts").insert({ title, body, published: true, created_by: user!.id });
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/espace");
}

export async function createReport(formData: FormData) {
  const { supabase } = await import("@/lib/supabase/server").then(m => m.createClient());
  const category = String(formData.get("category") || "").trim();
  const description = String(formData.get("description") || "").trim();
  if (!category || !description) throw new Error("Catégorie et description obligatoires.");
  const { error } = await supabase.from("reports").insert({ category, description });
  if (error) throw new Error(error.message);
  revalidatePath("/signaler");
}