import docs from "./docs.json";
import { MoreView } from "./ui";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** নীতিমালা and গোপনীয়তা: the owner's numbered sections, word for word. */
export function DocPage({ doc, title }: { doc: keyof typeof docs; title: string }) {
  return (
    <MoreView title={title}>
      <div>
        <span className="mp-dmeta">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          শেষ হালনাগাদ: ১৬ ডিসেম্বর, ২০২৬
        </span>
      </div>
      {docs[doc].map((section, index) => (
        <div className="mp-dsec" key={section.title}>
          <span className="mp-dn">{BN_DIGITS[index + 1]}</span>
          <div>
            <h3>{section.title}</h3>
            <p>{section.body}</p>
          </div>
        </div>
      ))}
    </MoreView>
  );
}
