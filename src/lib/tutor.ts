import { z } from "zod";

/** The tutor sees at most this many of the latest messages. */
export const TUTOR_HISTORY = 40;

export const tutorRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(8000),
      }),
    )
    .min(1)
    .max(TUTOR_HISTORY),
  /** Voice mode: short spoken-style answers with no Markdown. */
  voice: z.boolean().optional(),
});

export type TutorMessage = z.infer<typeof tutorRequestSchema>["messages"][number];
