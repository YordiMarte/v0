export type Role = "owner" | "admin" | "member";

export type Organization = { id: string; name: string; slug: string; created_at: string };
export type Membership = { organization: Organization; role: Role };
export type Me = { id: number; email: string; full_name: string; memberships: Membership[] };

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type DocumentStatus = "pending" | "processing" | "ready" | "failed";
export type DocumentItem = {
  id: string;
  original_name: string;
  content_type: string;
  size_bytes: number;
  status: DocumentStatus;
  error_message: string;
  uploaded_by: string | null;
  created_at: string;
};

export type Source = {
  ref: number;
  document_id: string;
  document_name: string;
  position: number;
  excerpt: string;
  distance: number;
  cited: boolean;
};

export type ActionStatus = "proposed" | "executed" | "rejected" | "expired" | "failed";
export type ActionItem = {
  id: string;
  tool: string;
  arguments: Record<string, unknown>;
  summary: string;
  status: ActionStatus;
  result: Record<string, unknown>;
  expires_at: string;
  decided_at: string | null;
};

export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  sources: Source[];
  action: ActionItem | null;
  created_at: string;
};

export type ConversationSummary = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};
export type ConversationDetail = ConversationSummary & { messages: ChatMessage[] };
export type AskResponse = { user_message: ChatMessage; assistant_message: ChatMessage };

export type Ticket = {
  id: string;
  title: string;
  description: string;
  priority: "low" | "medium" | "high";
  created_by: string | null;
  created_at: string;
};