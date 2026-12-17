import { createHash } from "node:crypto";
import { processCommand, type CommandResult } from "./custody";
import { env } from "./env";
import { parseCommand } from "./parser";
import { normalizePhone } from "./phone";
import { getSupabaseAdmin } from "./supabase-server";
import { listInboundWhatsAppMessages, sendWhatsApp, whatsAppAddress, type TwilioMessage } from "./twilio";

/**
 * No-webhook polling fallback.
 *
 * Some Twilio accounts cannot access sandbox webhook settings, so instead of
 * Twilio pushing messages to us, we periodically list recent inbound
 * messages to our WhatsApp sender via the Twilio REST API and run
 * CHAINTRACE commands through exactly the same engine as the webhook.
 *
 * Dedupe / concurrency: each MessageSid is claimed by INSERTING a row into
 * processed_messages before any processing. The unique constraint on
 * message_sid means only one concurrent poller wins the claim; everyone
 * else sees a duplicate and skips. A claimed message is never reprocessed,
 * even if the reply send fails, because re-running a command could repeat
 * custody effects.
 */

export type MessageClassification =
  | { kind: "command"; senderPhone: string }
  | { kind: "ignore"; reason: string };

export function classifyMessage(message: TwilioMessage, ourSender: string): MessageClassification {
  const ourAddress = whatsAppAddress(ourSender).toLowerCase();
  if (message.direction && !message.direction.startsWith("inbound")) {
    return { kind: "ignore", reason: `not inbound (${message.direction})` };
  }
  if (message.to.toLowerCase() !== ourAddress) {
    return { kind: "ignore", reason: "not addressed to the CHAINTRACE sender" };
  }
  const senderPhone = normalizePhone(message.from);
  if (!senderPhone) return { kind: "ignore", reason: "unreadable sender number" };
  if (normalizePhone(ourSender) === senderPhone) {
    return { kind: "ignore", reason: "sent by CHAINTRACE itself" };
  }
  const body = message.body.trim();
  if (/^join\s+\S+/i.test(body)) return { kind: "ignore", reason: "sandbox join phrase" };
  if (parseCommand(body).type === "unknown") {
    return { kind: "ignore", reason: "not a CHAINTRACE command" };
  }
  return { kind: "command", senderPhone };
}

export interface ClaimRecord {
  messageSid: string;
  senderPhone: string | null;
  bodyPreview: string;
  bodyHash: string;
}

export interface PollDeps {
  /** Insert-first claim. Resolves true only for the caller that wins. */
  claim: (record: ClaimRecord) => Promise<boolean>;
  complete: (messageSid: string, status: "processed" | "ignored" | "failed", result: string) => Promise<void>;
  process: (fromPhone: string, body: string) => Promise<CommandResult>;
  reply: (toPhone: string, body: string) => Promise<{ sent: boolean; reason?: string }>;
}

export interface PollSummary {
  scanned: number;
  processed: number;
  ignored: number;
  duplicates: number;
  repliesSent: number;
  failures: number;
  details: Array<{ sid: string; outcome: string; chainCode?: string; replySent?: boolean; replyError?: string }>;
}

export async function pollMessages(
  messages: TwilioMessage[],
  ourSender: string,
  deps: PollDeps,
): Promise<PollSummary> {
  const summary: PollSummary = {
    scanned: messages.length,
    processed: 0,
    ignored: 0,
    duplicates: 0,
    repliesSent: 0,
    failures: 0,
    details: [],
  };

  // Oldest first so NEW CHAIN is processed before its HANDOVER/CONFIRM.
  const ordered = [...messages].sort((a, b) => {
    const aTime = a.dateCreated ? new Date(a.dateCreated).getTime() : 0;
    const bTime = b.dateCreated ? new Date(b.dateCreated).getTime() : 0;
    return aTime - bTime;
  });

  for (const message of ordered) {
    if (!message.sid) {
      summary.ignored += 1;
      continue;
    }
    const classification = classifyMessage(message, ourSender);
    const claimed = await deps.claim({
      messageSid: message.sid,
      senderPhone: normalizePhone(message.from),
      bodyPreview: message.body.slice(0, 200),
      bodyHash: createHash("sha256").update(message.body).digest("hex"),
    });
    if (!claimed) {
      summary.duplicates += 1;
      summary.details.push({ sid: message.sid, outcome: "duplicate (already claimed)" });
      continue;
    }

    if (classification.kind === "ignore") {
      await deps.complete(message.sid, "ignored", classification.reason);
      summary.ignored += 1;
      summary.details.push({ sid: message.sid, outcome: `ignored: ${classification.reason}` });
      continue;
    }

    try {
      const result = await deps.process(classification.senderPhone, message.body);
      const reply = await deps.reply(classification.senderPhone, result.reply);
      let notificationNote = "";
      if (result.notification) {
        const notified = await deps.reply(result.notification.to, result.notification.body);
        notificationNote = notified.sent
          ? " Receiver notified."
          : ` Receiver notification failed: ${notified.reason ?? "unknown"}.`;
        if (notified.sent) summary.repliesSent += 1;
      }
      if (reply.sent) summary.repliesSent += 1;
      await deps.complete(
        message.sid,
        "processed",
        `${result.reply}${reply.sent ? "" : ` [reply not sent: ${reply.reason ?? "unknown"}]`}${notificationNote}`.slice(0, 1000),
      );
      summary.processed += 1;
      summary.details.push({ sid: message.sid, outcome: "processed", chainCode: result.chainCode, replySent: reply.sent, replyError: reply.sent ? undefined : reply.reason });
    } catch (error) {
      // The claim row stays, so this message will not be reprocessed and
      // custody effects cannot repeat. The failure is recorded for review;
      // an admin can re-run the command via the simulator if appropriate.
      const reason = error instanceof Error ? error.message : "Unknown polling error.";
      await deps.complete(message.sid, "failed", reason.slice(0, 1000)).catch(() => undefined);
      summary.failures += 1;
      summary.details.push({ sid: message.sid, outcome: `failed: ${reason}` });
    }
  }

  return summary;
}

/** Production dependencies backed by Supabase + Twilio. */
export function productionPollDeps(): PollDeps {
  const supabase = getSupabaseAdmin();
  return {
    claim: async (record) => {
      const { error } = await supabase.from("processed_messages").insert({
        message_sid: record.messageSid,
        sender_phone: record.senderPhone,
        body_preview: record.bodyPreview,
        body_hash: record.bodyHash,
        status: "claimed",
      });
      if (!error) return true;
      // 23505 = unique_violation: another poller (or an earlier run) claimed it.
      if ((error as { code?: string }).code === "23505" || /duplicate|unique/i.test(error.message)) {
        return false;
      }
      throw new Error(
        /does not exist|schema cache|Could not find/i.test(error.message)
          ? "processed_messages table is missing. Run supabase/migration_chaintrace.sql in the Supabase SQL Editor."
          : error.message,
      );
    },
    complete: async (messageSid, status, result) => {
      const { error } = await supabase
        .from("processed_messages")
        .update({ status, result, processed_at: new Date().toISOString() })
        .eq("message_sid", messageSid);
      if (error) console.error("processed_messages update failed", error.message);
    },
    process: (fromPhone, body) => processCommand({ fromPhone, body, source: "whatsapp" }),
    reply: (toPhone, body) => sendWhatsApp(toPhone, body),
  };
}

export async function pollWhatsAppInbox(pageSize = 50): Promise<PollSummary> {
  const messages = await listInboundWhatsAppMessages(pageSize);
  return pollMessages(messages, env.twilioWhatsAppFrom, productionPollDeps());
}
