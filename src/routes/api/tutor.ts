import { createFileRoute } from "@tanstack/react-router";

// The handler checks the caller's session itself: a page guard does not protect this URL.
export const Route = createFileRoute("/api/tutor")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { answerStudent } = await import("@/lib/tutor.server");
        return answerStudent(request);
      },
    },
  },
});
