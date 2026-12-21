import { createFileRoute } from "@tanstack/react-router";

// The tutor endpoint is answered in the browser (see tutor.ts); this keeps the route tree intact.
export const Route = createFileRoute("/api/tutor")({ component: () => null });
