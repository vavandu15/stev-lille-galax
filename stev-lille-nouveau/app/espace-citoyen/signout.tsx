
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default function SignOut() {
  async function logout() {
    "use server";

    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/");
  }

  return (
    <form action={logout}>
      <button
        className="button button-small button-outline"
        type="submit"
      >
        Déconnexion
      </button>
    </form>
  );
}
