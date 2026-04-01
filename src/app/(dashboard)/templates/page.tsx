import { createClient } from "@/lib/supabase/server";
import { TemplatesBrowser } from "./templates-browser";

export default async function TemplatesPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <p className="text-sm text-bone-200">Sign in to browse templates.</p>;
  }

  // RLS handles filtering: public + own
  const { data: templates } = await supabase
    .from("project_templates")
    .select("*")
    .order("use_count", { ascending: false });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-bone-50">
        Templates
      </h1>
      <TemplatesBrowser
        templates={(templates ?? []) as TemplateRow[]}
        userId={user.id}
      />
    </div>
  );
}

// Inline type for the server → client boundary
interface TemplateRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  category: string;
  is_public: boolean;
  use_count: number;
  template_data: Record<string, unknown>;
  created_at: string;
}

export type { TemplateRow };
