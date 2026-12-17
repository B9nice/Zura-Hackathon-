"use client";
import { useEffect, useState } from "react";

const DICT: Record<string, Record<string, string>> = {
  pcm: {
    "For schools": "For schools", "How it works": "How e dey work", Security: "Security",
    Applications: "Where dem fit use am", "Secret QR": "Secret QR", "Open dashboard": "Open dashboard",
    "Register a document": "Register document", "Verify a chain code": "Check chain code",
    "Verify a chain": "Check chain", "QR-sealed exam packs": "Exam pack wey QR seal",
    "Scan monitoring": "Scan monitoring", "Tamper-evident history": "History wey expose tampering",
    "Track by chain ID": "Track with chain ID", "Trace chain": "Trace am",
    "Create a secret QR": "Create secret QR", "Send a secret as a QR code. 🔐": "Send secret as QR code. 🔐",
    "Trace goods. Know when one goes missing. 🔎": "Trace goods. Know when one miss. 🔎",
    "Proof, not promises.": "Proof, no be promise.",
    "Send a secret as a QR code 🔐": "Send secret as QR code 🔐",
    "Trace files & goods 🔎": "Trace files & goods 🔎",
    "Create secret QR code": "Create secret QR code", "Open secret": "Open secret",
    "Trace this chain": "Trace this chain", "Chain ID": "Chain ID",
    "Secret message": "Secret message", "Voice message 🎙️": "Voice message 🎙️",
  },
  ha: {
    "For schools": "Don makarantu", "How it works": "Yadda yake aiki", Security: "Tsaro",
    Applications: "Amfani", "Open dashboard": "Buɗe dashboard",
    "Register a document": "Yi rajistar takarda", "Verify a chain code": "Tabbatar da lambar chain",
    "Verify a chain": "Tabbatar da chain", "Scan monitoring": "Sa ido kan scan",
    "Track by chain ID": "Bi ta lambar chain", "Trace chain": "Bi sawu",
    "Create a secret QR": "Ƙirƙiri QR na sirri", "Proof, not promises.": "Shaida, ba alkawari ba.",
    "Send a secret as a QR code 🔐": "Aika sirri a matsayin QR 🔐",
    "Trace files & goods 🔎": "Bi takardu da kaya 🔎",
    "Create secret QR code": "Ƙirƙiri QR na sirri", "Open secret": "Buɗe sirri",
    "Trace this chain": "Bi wannan chain", "Chain ID": "Lambar chain",
    "Secret message": "Saƙon sirri", "Voice message 🎙️": "Saƙon murya 🎙️",
  },
  yo: {
    "For schools": "Fun awọn ile-iwe", "How it works": "Bi o ṣe n ṣiṣẹ", Security: "Aabo",
    Applications: "Awọn lilo", "Open dashboard": "Ṣii dashboard",
    "Register a document": "Forukọsilẹ iwe", "Verify a chain code": "Ṣayẹwo koodu chain",
    "Verify a chain": "Ṣayẹwo chain", "Scan monitoring": "Ṣiṣe abojuto scan",
    "Track by chain ID": "Tọpa nipa ID chain", "Trace chain": "Tọpa",
    "Create a secret QR": "Ṣẹda QR aṣiri", "Proof, not promises.": "Ẹri, kii ṣe ileri.",
    "Send a secret as a QR code 🔐": "Fi aṣiri ranṣẹ bi QR 🔐",
    "Trace files & goods 🔎": "Tọpa awọn faili & ẹru 🔎",
    "Create secret QR code": "Ṣẹda QR aṣiri", "Open secret": "Ṣii aṣiri",
    "Trace this chain": "Tọpa chain yii", "Chain ID": "ID chain",
    "Secret message": "Ifiranṣẹ aṣiri", "Voice message 🎙️": "Ifiranṣẹ ohun 🎙️",
  },
  ig: {
    "For schools": "Maka ụlọ akwụkwọ", "How it works": "Otu o si arụ ọrụ", Security: "Nchekwa",
    Applications: "Ojiji", "Open dashboard": "Mepee dashboard",
    "Register a document": "Debanye akwụkwọ", "Verify a chain code": "Nyochaa koodu chain",
    "Verify a chain": "Nyochaa chain", "Scan monitoring": "Nleba anya scan",
    "Track by chain ID": "Soro site na ID chain", "Trace chain": "Soro",
    "Create a secret QR": "Mepụta QR nzuzo", "Proof, not promises.": "Ihe akaebe, ọ bụghị nkwa.",
    "Send a secret as a QR code 🔐": "Zipu nzuzo dị ka QR 🔐",
    "Trace files & goods 🔎": "Soro faịlụ & ngwaahịa 🔎",
    "Create secret QR code": "Mepụta QR nzuzo", "Open secret": "Mepee nzuzo",
    "Trace this chain": "Soro chain a", "Chain ID": "ID chain",
    "Secret message": "Ozi nzuzo", "Voice message 🎙️": "Ozi olu 🎙️",
  },
};

function apply(lang: string) {
  const dict = DICT[lang] ?? {};
  document.querySelectorAll<HTMLElement>("a, button, h1, h2, h3, label, span, p, small").forEach((el) => {
    if (el.children.length > 0) return;
    const original = el.dataset.en ?? el.textContent?.trim() ?? "";
    if (!el.dataset.en) el.dataset.en = original;
    el.textContent = lang === "en" ? original : dict[original] ?? original;
  });
}

export default function LanguageSwitcher() {
  const [lang, setLang] = useState("en");
  useEffect(() => {
    const saved = localStorage.getItem("prova-lang") ?? "en";
    setLang(saved);
    const t = setTimeout(() => apply(saved), 50);
    return () => clearTimeout(t);
  }, []);
  return (
    <select
      aria-label="Language"
      value={lang}
      onChange={(e) => {
        setLang(e.target.value);
        localStorage.setItem("prova-lang", e.target.value);
        apply(e.target.value);
      }}
      style={{
        background: "rgba(255,255,255,0.05)", color: "var(--text)",
        border: "1px solid var(--line-strong)", borderRadius: 10,
        padding: "5px 4px", fontSize: "0.76rem", width: 72, maxWidth: 72,
      }}
    >
      <option value="en">🌐 EN</option>
      <option value="pcm">Pidgin</option>
      <option value="ha">Hausa</option>
      <option value="yo">Yorùbá</option>
      <option value="ig">Igbo</option>
    </select>
  );
}
