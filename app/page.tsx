import Link from "next/link";
import { Logo } from "@/components/ui";

const problems = [
  {
    icon: "?",
    title: "Who has it right now?",
    text: "Items pass through senders, couriers, agents and receivers. When something goes missing, nobody can prove where custody broke.",
  },
  {
    icon: "⇄",
    title: "Handovers go unrecorded",
    text: "Verbal handovers and chat screenshots are easy to dispute, edit or lose. There is no single trusted record of who accepted what, and when.",
  },
  {
    icon: "⚠",
    title: "Tampering is invisible",
    text: "Delivery status says “delivered”. It does not show whether the record was altered, a transfer was unauthorized, or a confirmation was duplicated.",
  },
];

const innovations = [
  {
    icon: "✉",
    title: "WhatsApp-native custody",
    text: "No new app for couriers or receivers. Create chains, hand over, confirm and verify with simple WhatsApp commands through Twilio.",
  },
  {
    icon: "⛓",
    title: "Hash-linked event history",
    text: "Every custody event is SHA-256 hash-linked to the previous one and stored append-only. Altering history breaks the chain — and verification shows it.",
  },
  {
    icon: "▦",
    title: "QR verification for anyone",
    text: "Each chain gets a QR code opening a public verification page: status, route, timeline and integrity result, with phone numbers masked.",
  },
  {
    icon: "◉",
    title: "Suspicious-activity flags",
    text: "Unauthorized transfers, wrong confirmers, duplicate confirmations and expired handovers are flagged automatically and written to the audit trail.",
  },
  {
    icon: "✓",
    title: "Receiver-confirmed custody",
    text: "Custody never changes on the sender's word alone. The intended receiver must confirm from their own number before custody moves.",
  },
  {
    icon: "▤",
    title: "Evidence & audit trail",
    text: "Attach photos and documents to a chain, and review every creation, transfer, confirmation and verification attempt in one audit history.",
  },
];

const useCases = [
  ["Logistics & courier firms", "Prove exactly which agent held a parcel at every step between cities."],
  ["Medical & lab supplies", "Maintain a defensible custody record for samples, reagents and equipment."],
  ["Legal & financial documents", "Show who released and received sensitive files, with timestamps."],
  ["Equipment & asset lending", "Track laptops, tools and instruments as they move between teams."],
  ["E-commerce deliveries", "Replace “the rider said so” with receiver-confirmed delivery."],
  ["NGOs & aid distribution", "Demonstrate accountable handover of relief items to field partners."],
];

export default function LandingPage() {
  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" aria-label="CHAINTRACE home">
            <Logo />
          </Link>
          <nav className="site-nav" aria-label="Site">
            <a className="hide-mobile" href="#problem">Problem</a>
            <a className="hide-mobile" href="#how">How it works</a>
            <a className="hide-mobile" href="#security">Security</a>
            <Link href="/verify">Verify a chain</Link>
            <Link className="btn btn-primary btn-small" href="/dashboard">Open dashboard</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="wrap hero">
          <div>
            <p className="eyebrow">WhatsApp-powered chain of custody</p>
            <h1>
              Every handover, <span className="accent">proven.</span>
            </h1>
            <p className="hero-lede">
              CHAINTRACE registers physical items, records receiver-confirmed handovers over
              WhatsApp, and seals the history in a hash-linked, append-only record anyone can
              verify by QR code.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" href="/register">Register an item</Link>
              <Link className="btn btn-secondary" href="/verify">Verify a chain code</Link>
            </div>
            <div className="hero-points">
              <span>No app for couriers</span>
              <span>Receiver-confirmed custody</span>
              <span>Tamper-evident history</span>
            </div>
          </div>

          <div className="hero-panel" aria-label="Illustrative custody timeline">
            <div className="hero-panel-head">
              <div>
                <div className="chain-code">ZR-4829-XK</div>
                <span className="muted small">Illustrative flow — laptop, Lagos to Abuja</span>
              </div>
              <span className="pill pill-active">Active · in transit</span>
            </div>
            <div className="route-line">
              <strong>Lagos</strong>
              <span className="track" />
              <strong>Abuja</strong>
            </div>
            <ol className="timeline-mini">
              <li>
                <div>
                  <strong>Chain created by sender</strong>
                  <span>Registered over WhatsApp · code issued</span>
                  <div className="hash-chip">hash 9f2c…a41b · prev 0000…0000</div>
                </div>
              </li>
              <li>
                <div>
                  <strong>Handover initiated to delivery agent</strong>
                  <span>Custody pending — sender still accountable</span>
                  <div className="hash-chip">hash 51de…77c0 · prev 9f2c…a41b</div>
                </div>
              </li>
              <li>
                <div>
                  <strong>Agent confirmed receipt</strong>
                  <span>Confirmed from the agent&apos;s own number</span>
                  <div className="hash-chip">hash b807…3e9d · prev 51de…77c0</div>
                </div>
              </li>
              <li>
                <div>
                  <strong>Awaiting final delivery confirmation</strong>
                  <span>Receiving organisation confirms in Abuja</span>
                  <div className="hash-chip">QR verification open to judges &amp; auditors</div>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section className="wrap section" id="problem">
          <div className="section-head">
            <p className="eyebrow">The problem</p>
            <h2>Delivery tracking tells you where. Custody tells you who.</h2>
            <p>
              Valuable equipment, documents, medical supplies and deliveries pass through many
              hands. Existing systems track status; they rarely establish a trustworthy record
              of who released an item, who holds it now, and where the chain broke.
            </p>
          </div>
          <div className="grid-3">
            {problems.map((item) => (
              <article className="card feature-card" key={item.title}>
                <div className="feature-icon" aria-hidden="true">{item.icon}</div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="wrap section" id="how">
          <div className="section-head">
            <p className="eyebrow">How it works</p>
            <h2>Four WhatsApp messages. One unbroken record.</h2>
          </div>
          <div className="steps">
            <div className="step">
              <h3>Register</h3>
              <p>Send <code>NEW CHAIN: Laptop FROM Lagos TO Abuja</code>. CHAINTRACE issues a unique code and QR label.</p>
            </div>
            <div className="step">
              <h3>Hand over</h3>
              <p>The current custodian sends <code>HANDOVER: CODE TO +234…</code>. Custody stays put until the receiver acts.</p>
            </div>
            <div className="step">
              <h3>Confirm</h3>
              <p>The receiver replies <code>CONFIRM: CODE</code> from their own number. Only then does custody change.</p>
            </div>
            <div className="step">
              <h3>Verify</h3>
              <p>Anyone can send <code>VERIFY: CODE</code> or scan the QR code to check status, warnings and record integrity.</p>
            </div>
          </div>

          <div className="grid-2" style={{ marginTop: 44 }}>
            <div className="command-card">
              <header>
                <span>WhatsApp commands</span>
                <span>via Twilio</span>
              </header>
              <div className="command-list">
                <div><code>NEW CHAIN: Laptop FROM Lagos TO Abuja</code><span>Create a chain and receive its code</span></div>
                <div><code>STATUS: ZR-4829-XK</code><span>Item, route, custodian and latest verified handover</span></div>
                <div><code>HANDOVER: ZR-4829-XK TO +2348012345678</code><span>Start a pending handover (add FINAL for delivery)</span></div>
                <div><code>CONFIRM: ZR-4829-XK</code><span>Receiver accepts custody</span></div>
                <div><code>VERIFY: ZR-4829-XK</code><span>Existence, status, warnings and integrity</span></div>
              </div>
            </div>
            <div className="card">
              <p className="eyebrow">The dashboard</p>
              <h3>Operations see everything. Couriers need nothing new.</h3>
              <p className="muted" style={{ marginTop: 10 }}>
                Administrators manage chains, handovers, evidence, flags and audit history in a
                secure web dashboard, while senders, agents and receivers interact entirely
                through WhatsApp — the tool already in their pocket.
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
              not by itself prove the physical item is authentic.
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

        <section className="wrap section">
          <div className="section-head">
            <p className="eyebrow">Real-world applications</p>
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

        <section className="wrap">
          <div className="cta-band">
            <h2>Start your first chain of custody.</h2>
            <p>
              Register an item in the dashboard, or send the NEW CHAIN command on WhatsApp.
              Then hand it over — and let the record speak for itself.
            </p>
            <div className="hero-actions" style={{ justifyContent: "center" }}>
              <Link className="btn btn-primary" href="/register">Register an item</Link>
              <Link className="btn btn-secondary" href="/verify">Verify a chain</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <Logo />
          <span>CHAINTRACE — digital record integrity for physical custody. Hash verification does not by itself prove physical authenticity.</span>
        </div>
      </footer>
    </>
  );
}
