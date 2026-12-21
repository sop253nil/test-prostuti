import { useQuery } from "@tanstack/react-query";
import { SUPPORT_WHATSAPP, whatsappLink } from "@/lib/support";
import { siteContactQuery, supportLink } from "@/lib/site";
import { MoreView, showToast } from "./ui";
import { useT } from "./i18n";
import { WA_PATH } from "./wa";

const TIPS = [
  "তোমার নাম ও অ্যাকাউন্টের ফোন নম্বর",
  "সমস্যাটা ঠিক কোথায় হচ্ছে, সম্ভব হলে স্ক্রিনশট সহ",
  "কোন ফোন বা ডিভাইস ব্যবহার করছ",
];

export function SupportPage() {
  const { t } = useT();
  const { data: contact } = useQuery(siteContactQuery);
  const openChat = () => {
    const link = supportLink(contact?.whatsappUrl ?? "") ?? whatsappLink(SUPPORT_WHATSAPP);
    if (!link) {
      showToast(t("সাপোর্ট নম্বর শীঘ্রই যুক্ত হবে"));
      return;
    }
    window.open(link, "_blank", "noopener");
  };

  return (
    <MoreView title="সাপোর্ট">
      <div className="mp-card mp-hero">
        <div className="mp-wab"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#25D366" d={WA_PATH} /></svg></div>
        <h2>সাপোর্ট টিমের সাথে কথা বলো</h2>
        <p>অ্যাপ ব্যবহারে কোনো সমস্যা হলে বা কিছু জানার থাকলে সরাসরি WhatsApp-এ আমাদের মেসেজ করো।</p>
        <button type="button" className="mp-wbtn" onClick={openChat}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d={WA_PATH} /></svg>
          <span>WhatsApp-এ মেসেজ করো</span>
        </button>
        <div className="mp-cis">
          <span className="mp-ci"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> সকাল ১০টা – রাত ১০টা</span>
          <span className="mp-ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg> সাধারণত দ্রুত উত্তর</span>
        </div>
      </div>
      <div className="mp-card">
        <h3 className="mp-ch">দ্রুত সমাধানের জন্য মেসেজে যা জানাবে</h3>
        <ul className="mp-tl">
          {TIPS.map((tip) => (
            <li key={tip}><i>✓</i><span>{tip}</span></li>
          ))}
        </ul>
      </div>
    </MoreView>
  );
}
