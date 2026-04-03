import { createClient } from "@/lib/supabase/server";
import { SettingsView } from "./settings-view";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return <p className="text-sm text-bone-200">Sign in to view settings.</p>;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return (
    <SettingsView
      email={user.email ?? ""}
      profile={{
        full_name: profile?.full_name ?? "",
        job_title: profile?.job_title ?? "",
        organization: profile?.organization ?? "",
        ai_preferences: (profile?.ai_preferences ?? {}) as Record<string, string>,
        export_preferences: (profile?.export_preferences ?? {}) as Record<string, unknown>,
      }}
    />
  );
}
