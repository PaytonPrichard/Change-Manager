import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { analyzeProject, type AnalysisStep } from "@/lib/ai/chains";

const inputSchema = z.object({
  projectId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { projectId } = parsed.data;
    const supabase = await createClient();

    // Auth check — RLS ensures the user owns this project
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Verify project exists and belongs to user (RLS handles ownership)
    const { data: project, error: projectErr } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .single();

    if (projectErr || !project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Set up AbortController linked to the request
    const abortController = new AbortController();
    request.signal.addEventListener("abort", () => abortController.abort());

    // Create a streaming response with NDJSON progress updates
    const encoder = new TextEncoder();
    let lastStepName = "";

    const stream = new ReadableStream({
      async start(controller) {
        function send(data: Record<string, unknown>) {
          controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
        }

        const onProgress = (status: AnalysisStep) => {
          switch (status.step) {
            case "analyzing_change":
              if (lastStepName && lastStepName !== "analyzing_change") {
                send({ step: lastStepName, status: "complete" });
              }
              lastStepName = "analyzing_change";
              send({ step: "analyzing_change", status: "in_progress" });
              break;

            case "mapping_roles":
              if (lastStepName && lastStepName !== "mapping_roles") {
                send({ step: lastStepName, status: "complete" });
              }
              lastStepName = "mapping_roles";
              send({ step: "mapping_roles", status: "in_progress" });
              break;

            case "generating_impact":
              if (lastStepName && lastStepName !== "generating_impacts") {
                send({ step: lastStepName, status: "complete" });
              }
              lastStepName = "generating_impacts";
              send({
                step: "generating_impacts",
                status: "in_progress",
                current: status.roleName,
                progress: `${status.current}/${status.total}`,
              });
              break;

            case "complete":
              if (lastStepName) {
                send({ step: lastStepName, status: "complete" });
              }
              send({ step: "complete", status: "complete" });
              break;

            case "error":
              send({
                step: lastStepName || "unknown",
                status: "error",
                message: status.message,
              });
              break;
          }
        };

        try {
          const result = await analyzeProject(
            projectId,
            onProgress,
            abortController.signal
          );

          // Send summary of any failed impacts
          const failed = result.impacts.filter((i) => !i.success);
          if (failed.length > 0) {
            send({
              step: "warnings",
              status: "complete",
              failedRoles: failed.map((f) => ({
                role: f.roleTitle,
                error: f.error,
              })),
            });
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : "Analysis failed";
          send({ step: lastStepName || "unknown", status: "error", message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
