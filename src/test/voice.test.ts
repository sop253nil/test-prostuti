import { describe, expect, it } from "vitest";
import { pickVoice, stripForSpeech, takeSentences } from "@/lib/voice";

describe("voice helpers", () => {
  it("removes Markdown before speaking", () => {
    expect(stripForSpeech("## শিরোনাম\n- **প্রথম** কথা\n- দ্বিতীয় `কোড`")).toBe("শিরোনাম প্রথম কথা দ্বিতীয় কোড");
    expect(stripForSpeech("দেখো [এখানে](https://x.y) আছে")).toBe("দেখো এখানে আছে");
  });
  it("cuts streamed text into finished sentences", () => {
    const a = takeSentences("নিউটনের প্রথম সূত্র হলো জড়তা। দ্বিতীয় সূত্রে বল");
    expect(a.ready).toEqual(["নিউটনের প্রথম সূত্র হলো জড়তা।"]);
    expect(a.rest).toBe(" দ্বিতীয় সূত্রে বল");
    const b = takeSentences(a.rest + " বাড়লে ত্বরণ বাড়ে", true);
    expect(b.ready).toEqual(["দ্বিতীয় সূত্রে বল বাড়লে ত্বরণ বাড়ে"]);
    expect(b.rest).toBe("");
  });
  it("picks a Bengali voice by gender and falls back to a pitch change", () => {
    const voices = [
      { name: "Microsoft Nabanita Online (Natural) - Bengali (Bangladesh)", lang: "bn-BD" },
      { name: "Microsoft Pradeep Online (Natural) - Bengali (India)", lang: "bn-IN" },
      { name: "Alex", lang: "en-US" },
    ];
    expect(pickVoice(voices, "female").voice?.name).toContain("Nabanita");
    expect(pickVoice(voices, "male").voice?.name).toContain("Pradeep");
    const single = pickVoice([{ name: "Google বাংলা (বাংলাদেশ)", lang: "bn-BD" }], "male");
    expect(single.exact).toBe(false);
    expect(single.pitch).toBeLessThan(1);
    expect(pickVoice([{ name: "Alex", lang: "en-US" }], "female").voice).toBeNull();
  });
});
