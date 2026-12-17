export type PlayerStatus = "available" | "drawn" | "sold" | "unsold";

export interface Team {
  id: string;
  name: string;
  short_code: string;
  color: string;
  sort_order: number;
  purse: number;
  budget_spent: number;
  budget_remaining: number;
  created_at: string;
  /** Added client-side by brandTeam(): true team colour, crest image, confetti palette. */
  fill?: string;
  dark?: boolean;
  logo?: string | null;
  confetti?: string[];
}

export interface Player {
  id: string;
  name: string;
  base_price: number;
  position: string;
  preferred_foot: string;
  age: number | null;
  category: string;
  photo_url: string | null;
  status: PlayerStatus;
  round_drawn: number | null;
  sold_price: number | null;
  team_id: string | null;
  sold_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuctionState {
  id: number;
  current_player_id: string | null;
  current_bid: number | null;
  current_round: number;
  is_complete: boolean;
  default_purse: number;
  /** Squad rules (may be missing on databases created before v1.1 until schema.sql is re-run). */
  min_squad?: number;
  max_squad?: number;
  min_bid?: number;
  updated_at: string;
}

export type ActivityType =
  | "DRAWN"
  | "SOLD"
  | "UNSOLD"
  | "RETURNED"
  | "ROUND_STARTED"
  | "SALE_UNDONE"
  | "UNSOLD_UNDONE"
  | "SALE_EDITED"
  | "IMPORT"
  | "RESET"
  | string;

export interface ActivityLog {
  id: number;
  type: ActivityType;
  message: string;
  player_id: string | null;
  player_name: string | null;
  team_id: string | null;
  team_name: string | null;
  price: number | null;
  round: number | null;
  undone: boolean;
  created_at: string;
}

/** Editable player fields (as sent by the admin UI). */
export interface PlayerInput {
  name: string;
  base_price: number;
  position: string;
  preferred_foot: string;
  age: number | null;
  category: string;
}
