/** Base-schema status values, exactly as in the user's chains table. */
export type ChainStatus = "active" | "completed";

export interface Chain {
  id: string;
  chain_code: string;
  item_description: string;
  sender_phone: string;
  origin_location: string;
  destination_location: string;
  current_custodian_phone: string;
  status: ChainStatus;
  is_flagged: boolean;
  flag_reason: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  receiver_name?: string | null;
  receiver_phone?: string | null;
  transporter_name?: string | null;
  transporter_phone?: string | null;
  vehicle_details?: string | null;
}

export interface CustodyEvent {
  id: string;
  chain_id: string;
  sequence: number;
  event_type: string;
  actor_phone: string | null;
  from_phone: string | null;
  to_phone: string | null;
  confirmation_status: string;
  evidence_url: string | null;
  metadata: Record<string, unknown>;
  prev_hash: string;
  event_hash: string;
  created_at: string;
}

export interface PendingHandover {
  id: string;
  chain_id: string;
  from_phone: string;
  to_phone: string;
  status: "pending" | "confirmed" | "expired" | "cancelled" | "rejected";
  is_final: boolean;
  note: string | null;
  expires_at: string;
  confirmed_at: string | null;
  created_at: string;
  chains?: Pick<Chain, "chain_code" | "item_description" | "origin_location" | "destination_location" | "status"> | null;
}

export interface EvidenceFile {
  id: string;
  chain_id: string;
  custody_event_id: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  public_url?: string | null;
  location_lat?: number | null;
  location_lng?: number | null;
  created_at: string;
  signed_url?: string | null;
}

export interface AuditLog {
  id: string;
  chain_id: string | null;
  actor: string | null;
  action: string;
  source: string;
  details: Record<string, unknown>;
  created_at: string;
  chains?: Pick<Chain, "chain_code"> | null;
}

export type CommandSource = "whatsapp" | "simulator" | "dashboard" | "public";
