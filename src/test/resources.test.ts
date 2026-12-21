import { describe, expect, it } from "vitest";
import { bulletLines, formatBytes, resourceInputSchema, resourceUploadSchema } from "@/lib/admin";

const base = { kind: "bullet", title: "নিউটনের সূত্র", body: "বল = ভর × ত্বরণ" };
describe("learning resources", () => {
  it("splits bullet text into clean points", () => {
    expect(bulletLines("- এক\n• দুই\n\n  * তিন  \nচার")).toEqual(["এক", "দুই", "তিন", "চার"]);
  });
  it("needs bullet text, and a file for a new one-shot book", () => {
    expect(resourceInputSchema.safeParse(base).success).toBe(true);
    expect(resourceInputSchema.safeParse({ ...base, body: "  " }).success).toBe(false);
    expect(resourceInputSchema.safeParse({ kind: "oneshot", title: "ওয়ান শট" }).success).toBe(false);
    expect(resourceInputSchema.safeParse({ kind: "oneshot", title: "ওয়ান শট", filePath: "oneshot/11111111-1111-4111-8111-111111111111.pdf", fileName: "a.pdf", fileSize: 10 }).success).toBe(true);
  });
  it("only allows files from the oneshot folder and a subject only with a level", () => {
    expect(resourceInputSchema.safeParse({ kind: "oneshot", title: "ওয়ান শট", filePath: "../secrets/x.pdf" }).success).toBe(false);
    expect(resourceInputSchema.safeParse({ ...base, subjectId: "11111111-1111-4111-8111-111111111111" }).success).toBe(false);
    expect(resourceInputSchema.safeParse({ ...base, levelValue: "ssc", subjectId: "11111111-1111-4111-8111-111111111111" }).success).toBe(true);
  });
  it("limits upload types and size", () => {
    expect(resourceUploadSchema.safeParse({ type: "application/pdf", size: 1000 }).success).toBe(true);
    expect(resourceUploadSchema.safeParse({ type: "application/x-msdownload", size: 1000 }).success).toBe(false);
    expect(resourceUploadSchema.safeParse({ type: "application/pdf", size: 60 * 1024 * 1024 }).success).toBe(false);
    expect(formatBytes(2 * 1048576)).toBe("2.0 MB");
  });
});
