import Link from "next/link";
import { Logo } from "@/components/ui";

const trustPoints = [
  ["QR-sealed documents", "Every exam pack or document gets a unique chain code and QR label."],
  ["Scan monitoring", "Each QR verification is recorded in the audit trail with time and result."],
  ["Tamper-evident record", "Hash-linked, append-only history exposes altered records immediately."],
  ["WhatsApp handovers", "Staff confirm custody from their own phones — no new app to learn."],
];

const schoolFlow = [
  ["1 · Seal", "The exams office registers the question pack and receives a chain code plus QR label for the sealed envelope."],
  ["2 · Hand over", "Each transfer — exams office to invigilator, invigilator to hall supervisor — is started on WhatsApp and only completes when the receiver confirms."],
  ["3 · Scan", "Anyone authorised scans the QR code to verify the pack is genuine, active and in the right hands. Every scan is logged."],
  ["4 · Detect", "Wrong confirmer, duplicate confirmation, expired handover or an altered record raises a flag on the dashboard instantly."],
];

const innovations = [
  {
    icon: "✉",
    title: "WhatsApp-native custody",
    text: "No new app for staff, couriers or receivers. Create chains, hand over, confirm and verify with simple WhatsApp commands through Twilio.",
  },
  {
    icon: "▦",
    title: "QR verification for anyone",
    text: "Each chain gets a QR code opening a public verification page: document, route, custodian, timeline and integrity result, with phone numbers masked.",
  },
  {
    icon: "◉",
    title: "Scan & activity monitoring",
    text: "Verification scans, unauthorized transfers, wrong confirmers and duplicate confirmations are recorded and flagged in the audit trail.",
  },
  {
    icon: "⛓",
    title: "Hash-linked event history",
    text: "Every custody event is SHA-256 hash-linked to the previous one and stored append-only. Altering history breaks the chain — and verification shows it.",
  },
  {
    icon: "✓",
    title: "Receiver-confirmed custody",
    text: "Custody never changes on the sender's word alone. The intended receiver must confirm from their own number before custody moves.",
  },
  {
    icon: "▤",
    title: "Evidence & audit trail",
    text: "Attach photos and documents to a chain, and review every creation, transfer, confirmation and scan in one audit history.",
  },
];

const useCases = [
  ["Schools & exam bodies", "Seal exam questions and result documents, monitor every scan, and prove who held them at each step."],
  ["Logistics & courier firms", "Prove exactly which agent held a parcel at every step between cities."],
  ["Medical & lab supplies", "Maintain a defensible custody record for samples, reagents and equipment."],
  ["Legal & financial documents", "Show who released and received sensitive files, with timestamps."],
  ["Equipment & asset lending", "Track laptops, tools and instruments as they move between teams."],
  ["NGOs & aid distribution", "Demonstrate accountable handover of relief items to field partners."],
];

export default function LandingPage() {
  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" aria-label="Prova home">
            <Logo />
          </Link>
          <nav className="site-nav" aria-label="Site">
            <a className="hide-mobile" href="#schools">For schools</a>
            <a className="hide-mobile" href="#how">How it works</a>
            <a className="hide-mobile" href="#security">Security</a>
            <a className="hide-mobile" href="#applications">Applications</a>
            <Link className="btn btn-primary btn-small" href="/secret">Secret QR</Link>
            <Link className="hide-mobile" href="/signup">Create account</Link>
            <Link className="hide-mobile" href="/verify">Verify a chain</Link>
            <Link className="btn btn-primary btn-small" href="/dashboard">Open dashboard</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="wrap hero">
          <div>
            <p className="eyebrow">Secure document &amp; asset custody</p>
            <h1>
              Exam questions, sealed. <span className="accent">Every scan, monitored.</span>
            </h1>
            <p className="hero-lede">
              Prova lets schools and organisations send exam questions and sensitive
              documents under a QR-sealed chain of custody. Each handover is confirmed on
              WhatsApp, each QR scan is recorded, and any tampering with the record is
              exposed by a hash-linked history.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" href="/register">Register a document</Link>
              <Link className="btn btn-secondary" href="/verify">Verify a chain code</Link>
            </div>
            <div className="hero-points">
              <span>QR-sealed exam packs</span>
              <span>Scan monitoring</span>
              <span>Tamper-evident history</span>
            </div>
          </div>

          <div className="hero-panel" aria-label="Illustrative exam document custody timeline">
            <div className="hero-panel-head">
              <div>
                <div className="chain-code">EX-7314-QP</div>
                <span className="muted small">Illustrative flow — WAEC-style question pack, Exams Office to Hall B</span>
              </div>
              <span className="pill pill-active">Sealed · in custody</span>
            </div>
            <div className="route-line">
              <strong>Exams Office</strong>
              <span className="track" />
              <strong>Hall B</strong>
            </div>
            <ol className="timeline-mini">
              <li>
                <div>
                  <strong>Question pack sealed &amp; registered</strong>
                  <span>Chain code and QR label issued</span>
                  <div className="hash-chip">hash 9f2c…a41b · prev 0000…0000</div>
                </div>
              </li>
              <li>
                <div>
                  <strong>Handover to chief invigilator</strong>
                  <span>Confirmed from the invigilator&apos;s own number</span>
                  <div className="hash-chip">hash 51de…77c0 · prev 9f2c…a41b</div>
                </div>
              </li>
              <li>
                <div>
                  <strong>QR scanned at Hall B entrance</strong>
                  <span>Scan recorded · integrity valid · no warnings</span>
                  <div className="hash-chip">scan logged in audit trail</div>
                </div>
              </li>
              <li>
                <div>
                  <strong>Awaiting final return confirmation</strong>
                  <span>Pack returns to the Exams Office after the paper</span>
                  <div className="hash-chip">any altered record breaks the hash chain</div>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section className="wrap">
          <div className="trust-strip">
            {trustPoints.map(([title, text]) => (
              <div className="trust-item" key={title}>
                <strong>{title}</strong>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="wrap section" id="schools">
          <div className="section-head">
            <p className="eyebrow">Built for schools &amp; exam security</p>
            <h2>From the exams office to the hall — with proof at every step.</h2>
            <p>
              Exam leakage and document tampering thrive where handovers are verbal and
              unrecorded. Prova replaces trust-me with evidence: a sealed chain code,
              receiver-confirmed handovers, monitored QR scans and automatic flags when
              something looks wrong.
            </p>
          </div>
          <div className="steps">
            {schoolFlow.map(([title, text]) => (
              <div className="step" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="wrap section" id="how">
          <div className="section-head">
            <p className="eyebrow">How it works</p>
            <h2>Four WhatsApp messages. One unbroken record.</h2>
          </div>
          <div className="grid-2">
            <div className="command-card">
              <header>
                <span>WhatsApp commands</span>
                <span>via Twilio</span>
              </header>
              <div className="command-list">
                <div><code>NEW CHAIN: Exam Questions FROM Exams Office TO Hall B</code><span>Create a chain and receive its code</span></div>
                <div><code>STATUS: EX-7314-QP</code><span>Document, route, custodian and latest verified handover</span></div>
                <div><code>HANDOVER: EX-7314-QP TO +2348012345678</code><span>Start a pending handover (add FINAL for delivery)</span></div>
                <div><code>CONFIRM: EX-7314-QP</code><span>Receiver accepts custody</span></div>
                <div><code>VERIFY: EX-7314-QP</code><span>Existence, status, warnings and integrity</span></div>
              </div>
            </div>
            <div className="card">
              <p className="eyebrow">The dashboard</p>
              <h3>Administrators see everything. Staff need nothing new.</h3>
              <p className="muted" style={{ marginTop: 10 }}>
                The exams office manages chains, handovers, evidence, flags, scan activity
                and audit history in a secure web dashboard, while invigilators, couriers
                and receivers interact entirely through WhatsApp — the tool already in
                their pocket.
              </p>
              <div className="inline-actions">
                <Link className="btn btn-primary" href="/dashboard">Open the dashboard</Link>
                <Link className="btn btn-secondary" href="/simulator">Try the command simulator</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="wrap section" id="security">
          <div className="section-head">
            <p className="eyebrow">Key innovations &amp; security</p>
            <h2>Built like evidence, not like a status page.</h2>
            <p>
              Append-only events, database triggers that reject edits, Row Level Security,
              Twilio signature validation and an admin allowlist protect the record at every
              layer. Honestly stated: a hash proves the digital record is unaltered — it does
              not by itself prove the physical document is authentic.
            </p>
          </div>
          <div className="grid-3">
            {innovations.map((item) => (
              <article className="card feature-card" key={item.title}>
                <div className="feature-icon" aria-hidden="true">{item.icon}</div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="wrap section" id="applications">
          <div className="section-head">
            <p className="eyebrow">Same custody engine, other applications</p>
            <h2>Wherever accountability changes hands.</h2>
          </div>
          <div className="grid-3">
            {useCases.map(([title, text]) => (
              <article className="card feature-card" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>



        <section className="wrap section" id="track">
          <div className="section-head">
            <p className="eyebrow">Track by chain ID</p>
            <h2>Trace goods. Know when one goes missing. 🔎</h2>
            <p>
              Government relief goods, exam packs, files — search any chain ID to see
              where it is, who has it, and whether a handover was never confirmed.
              If one item goes missing, Prova shows exactly where the chain broke. No account needed to track, verify, scan or open a Secret QR — only dashboard admins log in.
            </p>
          </div>
          <form action="/track" method="get" className="hero-actions">
            <input name="code" placeholder="Enter chain ID e.g. BS-6053-FH" aria-label="Chain ID"
              style={{ padding: "12px 16px", borderRadius: 12, border: "1px solid var(--line-strong)", background: "rgba(255,255,255,0.04)", color: "var(--text)", minWidth: 240, textTransform: "uppercase" }} />
            <button className="btn btn-primary" type="submit">Trace chain</button>
          </form>
        </section>

        <section className="wrap section" id="secret">
          <div className="section-head">
            <p className="eyebrow">Prova Secret QR</p>
            <h2>Send a secret as a QR code. 🔐</h2>
            <p>
              Type a secret text or attach an image, video or file. Prova locks it
              (encrypts it) on your phone and turns it into a QR code. The receiver
              scans it, enters the PIN, and sees your secret — nobody else can read it.
            </p>
          </div>
          <div className="hero-actions">
            <Link className="btn btn-primary" href="/secret">Create a secret QR</Link>
            <Link className="btn btn-secondary" href="/seal">Seal exam paper / product</Link>
          </div>
        </section>

        <section className="wrap">
          <div className="cta-band">
            <h2>Seal your next exam pack with a chain of custody.</h2>
            <p>
              Register a document in the dashboard, or send the NEW CHAIN command on
              WhatsApp. Then hand it over — and let the record speak for itself.
            </p>
            <div className="hero-actions" style={{ justifyContent: "center" }}>
              <Link className="btn btn-primary" href="/register">Register a document</Link>
              <Link className="btn btn-secondary" href="/verify">Verify a chain</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <Logo />
          <span>Prova — digital record integrity for physical custody. Hash verification does not by itself prove physical authenticity.</span>
        </div>
      </footer>
    </>
  );
}
