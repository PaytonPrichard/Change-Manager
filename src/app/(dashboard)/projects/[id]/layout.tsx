import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { ProjectNav } from "@/components/project/project-nav";

interface Props {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}

export default async function ProjectLayout({ params, children }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: project, error } = await supabase
    .from("projects")
    .select("id, name")
    .eq("id", id)
    .single();

  if (error || !project) {
    notFound();
  }

  return (
    <div>
      <ProjectNav projectId={project.id} projectName={project.name} />
      {children}
    </div>
  );
}
