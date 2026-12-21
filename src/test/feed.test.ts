import { describe, expect, it } from "vitest";
import { ago, toPost } from "@/lib/feed";

describe("feed helpers", () => {
  const now = new Date("2026-12-21T12:00:00Z").getTime();
  it("describes recent times in Bangla", () => {
    expect(ago("2026-12-21T11:59:50Z", now)).toBe("এইমাত্র");
    expect(ago("2026-12-21T11:55:00Z", now)).toBe("৫ মিনিট আগে");
    expect(ago("2026-12-21T09:00:00Z", now)).toBe("৩ ঘণ্টা আগে");
    expect(ago("2026-12-20T08:00:00Z", now)).toBe("গতকাল");
  });
  it("maps database rows (counts may arrive as strings)", () => {
    const p = toPost({ id: "1", user_id: "u", author_name: "রাফি", body: "hi", image_paths: null, created_at: "2026-12-21T00:00:00Z", likes: "3", liked: true, comments: 2 });
    expect(p).toMatchObject({ likes: 3, comments: 2, liked: true, images: [] });
  });
});
