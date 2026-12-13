import type { MemberSettings, ProfileValues } from "@/lib/validation/profile";
import type { HostPlan, HostSource } from "@/lib/ai/host-plan";
import type { MeetingItem } from "@/lib/ai/meeting-schema";

// Migrations own the schema. This projection covers the reads and writes used by the app.
type Readable<Row extends Record<string, unknown>, Insert = never, Update = never> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type ProfileRow = {
  id: string; user_id: string; onboarding_completed_at: string | null; updated_at: string;
  display_name: string | null; birth_date: string | null; age: number | null; gender: string | null;
  pronouns: string | null; biography: string | null; photo_path: string | null; current_city: string | null;
  hometown: string | null; college: string | null; graduation_year: number | null; professional_domain: string | null;
  account_type: "individual" | "organisation";
};
export type TableRow = {
  id: string; market: string; cycle_start: string; status: "forming" | "active" | "picking" | "completed" | "cancelled";
  opens_at: string; picks_open_at: string; closes_at: string; name: string; is_demo: boolean;
};
export type TableHistoryRow = Pick<TableRow, "id" | "name" | "cycle_start" | "opens_at" | "picks_open_at" | "closes_at" | "is_demo">
  & { phase: TableRow["status"]; left_at: string | null };
export type TableSeat = { seat: number; display_name: string; pronouns: string | null; hometown: string | null; is_self: boolean };
export type TableOverlap = { kind: "activity" | "language"; label: string; member_count: number };
export type TableChatMessage = { id: string; body: string; created_at: string; author: string; is_self: boolean; kind: "member" | "host" | "system" };
export type TableActivityState = {
  day: number | null; completed_days: number[]; can_participate: boolean;
  poll_id: string | null; question: string | null; options: string[] | null; totals: number[]; my_vote: number | null;
};
export type AllocationInput = {
  user_id: string; market: string; joined_at: string; hometown: string; interests: string[]; languages: string[];
  graduation_year: number | null; domain: string; modes: ("friendship" | "dating")[]; excluded_ids: string[];
  pass_id: string | null; fingerprint: string;
};
export type ExperienceRow = {
  id: string; title: string; description: string; city: string; venue: string; starts_at: string; price_paise: number; is_published: boolean;
  category: string; capacity: number; host_name: string; cancellation_policy: string; safety_information: string; is_demo: boolean;
  host_id: string | null; address: string | null; request_key: string | null;
};
type HostedEventInsert = Pick<ExperienceRow, "title" | "description" | "city" | "venue" | "starts_at" | "capacity" | "price_paise"
  | "category" | "is_published"> & { address: string; host_id: string; request_key: string };
export type Experience = Omit<ExperienceRow, "is_published" | "host_id" | "request_key"> & {
  available_slots: number; is_upcoming: boolean; host_kind: "individual" | "organisation" | null;
};
export type HostApplication = {
  id: string; user_id: string; host_kind: "individual" | "organisation"; display_name: string; city: string; about: string | null;
  social_link: string | null; proof_links: string[]; proof_paths: string[]; address_line: string | null;
  address_locality: string | null; postal_code: string | null; status: "pending" | "approved" | "rejected";
  review_note: string | null; submitted_at: string; reviewed_at: string | null; updated_at: string;
};
export type AdminHostApplication = Omit<HostApplication, "user_id"> & { email: string };
export type HostedEvent = {
  id: string; title: string; category: string; city: string; venue: string; address: string | null; starts_at: string;
  capacity: number; price_paise: number; is_published: boolean; is_demo: boolean; tickets_sold: number; gross_paise: number;
};
export type HostedAttendee = { booking_id: string; first_name: string; status: "pending" | "simulated_confirmed" | "cancelled"; confirmed_at: string | null };
export type Booking = { id: string; experience_id: string; title: string; city: string; venue: string; starts_at: string;
  status: "pending" | "simulated_confirmed" | "cancelled"; price_paise: number; confirmed_at: string | null; is_demo: boolean; can_cancel: boolean };
export type ExtraPass = { id: string; cycle_start: string; price_paise: number; created_at: string;
  is_simulated_purchase: boolean; status: "used" | "expired" | "queued" | "available" };
export type ExperienceInvite = { id: string; experience_id: string; title: string; author: string; is_demo: boolean; is_mine: boolean; accepted: boolean; paid: boolean };
export type Restaurant = {
  id: string; name: string; kind: "restaurant" | "cafe"; cuisine: string; description: string; city: string; area: string;
  address: string; cost_for_two_paise: number; opens_at: string; closes_at: string; max_party_size: number; is_demo: boolean;
};
export type RestaurantSlot = { slot: string; starts_at: string; remaining: number };
export type RestaurantReservation = {
  id: string; restaurant_id: string; name: string; kind: Restaurant["kind"]; city: string; area: string; address: string;
  reserved_for: string; party_size: number; note: string | null; status: "confirmed" | "paid" | "cancelled";
  bill_paise: number | null; discount_paise: number | null; paid_paise: number | null; paid_at: string | null;
  is_demo: boolean; can_cancel: boolean; can_pay: boolean;
};
export type ModerationReport = { id: string; category: string; status: string; reason: string; evidence: string | null;
  resolution_note: string | null; reported_name: string; source: string; created_at: string; updated_at: string };
export type DemoScenario = { id: string; name: string; market: string; phase: TableRow["status"]; is_operator: boolean; is_member: boolean };
export type ConnectionRow = { id: string; display_name: string; connected_at: string };
export type ConnectionCard = ConnectionRow & { shared_overlaps: string[]; last_message_at: string | null };
export type ConnectionProfile = { display_name: string; pronouns: string | null; hometown: string | null; biography: string | null; is_self: boolean };
export type PickOption = Omit<ConnectionProfile, "is_self"> & { seat: number; shared_overlaps: string[]; selected: boolean };
export type ConnectionRequest = Omit<ConnectionProfile, "is_self"> & {
  id: string; table_name: string; shared_overlaps: string[]; requested_at: string;
};
export type NotificationRow = {
  id: string; user_id: string; kind: "table_assigned" | "day_prompt" | "picks_open" | "mutual_match" | "booking_confirmed" | "invite_accepted" | "host_review"
    | "reservation_confirmed" | "connection_request" | "connection_accepted" | "meeting_suggestions";
  body: string; read_at: string | null; created_at: string; match_id: string | null; dismissed_at: string | null;
};
type SettingsRow = MemberSettings & { user_id: string };
type SaveProfileInput = Omit<ProfileValues, "languages"> & { languages: string[] };

export type AccountDatabase = {
  public: {
    Tables: {
      profiles: Readable<ProfileRow>;
      user_roles: Readable<{ id: string; user_id: string; role: "admin" }>;
      onboarding_drafts: Readable<{ user_id: string; answers: unknown; step: number; revision: number }>;
      member_settings: Readable<SettingsRow, SettingsRow, MemberSettings>;
      user_preferences: Readable<{
        user_id: string; intention: string | null; connection_intents: ("friendship" | "dating")[];
        preferred_genders: string[]; minimum_age: number; maximum_age: number;
      }>;
      user_interests: Readable<{ user_id: string; interest: string }>;
      user_languages: Readable<{ user_id: string; language: string }>;
      blocked_users: Readable<{ id: string; blocker_id: string; blocked_id: string }>;
      table_queue: Readable<{ id: string; user_id: string; cycle_start: string; market: string }>;
      tables: Readable<TableRow>;
      table_messages: Readable<{ id: string; table_id: string; sender_id: string | null; body: string; kind: TableChatMessage["kind"] },
        { table_id: string; sender_id: string; body: string }>;
      table_prompts: Readable<{ id: string; table_id: string; day: number; body: string }>;
      experiences: Readable<ExperienceRow, HostedEventInsert>;
      host_applications: Readable<HostApplication>;
      bookings: Readable<Pick<Booking, "id" | "experience_id" | "status" | "price_paise" | "confirmed_at"> & { user_id: string }>;
      notifications: Readable<NotificationRow, never, Pick<NotificationRow, "read_at">>;
      consent_records: Readable<{ purpose: string; policy_version: string; granted: boolean; created_at: string }>;
      ai_conversations: Readable<{ id: string; user_id: string; title: string; created_at: string; updated_at: string }>;
      ai_messages: Readable<{ id: string; conversation_id: string; request_id: string; role: "user" | "assistant"; body: string; created_at: string }>;
      meeting_saved: Readable<{ id: string; user_id: string; match_id: string; item_id: string; created_at: string }>;
    };
    Views: Record<never, never>;
    Functions: {
      my_ai_consent: { Args: { scope: string; decision?: boolean }; Returns: boolean };
      manage_tasha: { Args: { operation: string; target?: string; heading?: string }; Returns: string | null };
      begin_tasha: { Args: { actor: string; target: string; request_key: string; message: string; hourly_limit: number }; Returns: unknown };
      finish_tasha: { Args: { actor: string; target: string; request_key: string; token: string; reply?: string }; Returns: boolean };
      meeting_inventory: { Args: { target_match: string; chosen_city: string; weekend_only?: boolean }; Returns: MeetingItem[] };
      meeting_city: { Args: { connection: string; proposal?: string }; Returns: { mine: string | null; agreed: string | null }[] };
      cached_meeting_rank: { Args: { connection: string; lookup: string }; Returns: number[] | null };
      claim_meeting_rank: { Args: { actor: string; connection: string; fingerprint: string }; Returns: string | null };
      finish_meeting_rank: { Args: { actor: string; token: string; result: number[] }; Returns: boolean };
      save_meeting_item: { Args: { target_match: string; chosen_city: string; target_item: string; save: boolean }; Returns: boolean };
      dismiss_meeting_notice: { Args: { notice: string }; Returns: boolean };
      ai_lab_status: { Args: Record<never, never>; Returns: { last_success: string | null; latency_ms: number | null }[] };
      ai_lab_claim_diagnostic: { Args: Record<never, never>; Returns: boolean };
      ai_lab_record_success: { Args: { actor: string; latency: number }; Returns: boolean };
      ai_lab_day: { Args: { target_table: string; demo_day: number }; Returns: boolean };
      ai_lab_regenerate: { Args: { target_table: string; use_fallback: boolean }; Returns: boolean };
      ai_lab_create: { Args: { market_name: string }; Returns: string | null };
      ai_lab_hosts: { Args: Record<never, never>; Returns: { table_id: string; source: HostSource | null; day: number | null }[] };
      host_generation_options: { Args: { target_table: string }; Returns: { force_fallback: boolean }[] };
      pending_table_hosts: { Args: Record<never, never>; Returns: { id: string }[] };
      submit_safety_report: { Args: { scope: string; context_id: string; target_seat: number | null; message_id: string | null;
        report_category: string; description: string }; Returns: boolean };
      block_table_member: { Args: { target_table: string; target_seat: number }; Returns: boolean };
      moderation_queue: { Args: { status_filter: string; page_offset?: number }; Returns: ModerationReport[] };
      resolve_safety_report: { Args: { target_report: string; expected_updated_at: string; next_status: string; note: string }; Returns: boolean };
      my_account_export: { Args: Record<never, never>; Returns: unknown };
      evaluator_scenarios: { Args: Record<never, never>; Returns: DemoScenario[] };
      reset_evaluator_table: { Args: { target_table: string }; Returns: string | null };
      experience_catalog: { Args: { target_id?: string; city_filter?: string; category_filter?: string; max_price?: number }; Returns: Experience[] };
      experience_cities: { Args: Record<never, never>; Returns: { city: string }[] };
      checkout_experience: { Args: { target_experience: string; request_key: string; reviewed_price: number }; Returns: string };
      my_experience_bookings: { Args: Record<never, never>; Returns: Booking[] };
      cancel_experience_booking: { Args: { target_booking: string }; Returns: boolean };
      invite_table_to_experience: { Args: { target_table: string; target_experience: string }; Returns: boolean };
      my_table_experience_invites: { Args: { target_table: string }; Returns: ExperienceInvite[] };
      respond_to_experience_invite: { Args: { target_invite: string; accept: boolean }; Returns: boolean };
      purchase_extra_table_pass: { Args: { reviewed_cycle: string; reviewed_price: number }; Returns: string | null };
      queue_extra_table: { Args: { target_pass: string }; Returns: boolean };
      my_extra_table_passes: { Args: Record<never, never>; Returns: ExtraPass[] };
      admin_business_metrics: { Args: Record<never, never>; Returns: unknown };
      submit_host_application: {
        Args: { host_name: string; host_city: string; host_about: string | null; host_social_link: string | null;
          host_proof_links: string[]; host_proof_paths: string[]; host_address_line: string | null;
          host_address_locality: string | null; host_postal_code: string | null };
        Returns: string | null;
      };
      admin_host_applications: { Args: { status_filter: string; page_offset?: number }; Returns: AdminHostApplication[] };
      review_host_application: { Args: { target_application: string; expected_updated_at: string; approve: boolean; note: string | null }; Returns: boolean };
      my_hosted_events: { Args: Record<never, never>; Returns: HostedEvent[] };
      hosted_event_attendees: { Args: { target_experience: string }; Returns: HostedAttendee[] };
      restaurant_catalog: { Args: { target_id?: string; city_filter?: string; kind_filter?: string }; Returns: Restaurant[] };
      restaurant_cities: { Args: Record<never, never>; Returns: { city: string }[] };
      restaurant_slots: { Args: { target_restaurant: string; target_date: string }; Returns: RestaurantSlot[] };
      my_restaurant_reservations: { Args: Record<never, never>; Returns: RestaurantReservation[] };
      reserve_restaurant: {
        Args: { target_restaurant: string; reserved_at: string; party: number; request_note: string; request_key: string };
        Returns: string | null;
      };
      pay_restaurant_bill: { Args: { target_reservation: string; bill: number; reviewed_payable: number }; Returns: boolean };
      cancel_restaurant_reservation: { Args: { target_reservation: string }; Returns: boolean };
      save_onboarding_draft: {
        Args: { payload: ProfileValues; next_step: number; expected_revision: number }; Returns: number | null;
      };
      save_member_profile: {
        Args: { payload: SaveProfileInput; completing: boolean; expected_revision: number; expected_profile_version: string | null };
        Returns: string | null;
      };
      next_table_cycle: { Args: Record<never, never>; Returns: { cycle_start: string; starts_at: string }[] };
      join_weekly_queue: { Args: Record<never, never>; Returns: string };
      my_connections: { Args: Record<never, never>; Returns: ConnectionRow[] };
      my_pick_options: { Args: { target_table: string }; Returns: PickOption[] };
      submit_private_picks: { Args: { target_table: string; chosen_seats: number[] }; Returns: boolean };
      my_connection_cards: { Args: Record<never, never>; Returns: ConnectionCard[] };
      my_connection_requests: { Args: Record<never, never>; Returns: ConnectionRequest[] };
      answer_connection_request: { Args: { target_request: string; accept: boolean }; Returns: string | null };
      my_connection_detail: { Args: { target_match: string }; Returns: { id: string; connected_at: string; shared_overlaps: string[]; profiles: unknown }[] };
      my_live_connection_topic: { Args: { target_match: string }; Returns: string | null };
      close_connection: { Args: { target_match: string; operation: string; reason?: string }; Returns: boolean };
      send_private_message: { Args: { target_match: string; message: string; client_request: string }; Returns: boolean };
      read_private_feed: {
        Args: { target_match: string; before_at?: string; before_id?: string; page_size?: number };
        Returns: Omit<TableChatMessage, "kind">[];
      };
      my_blocked_members: { Args: Record<never, never>; Returns: { id: string; display_name: string }[] };
      my_table_people: { Args: { target_table: string }; Returns: { display_name: string; pronouns: string | null; hometown: string | null; seat: number }[] };
      current_table_cycle: { Args: Record<never, never>; Returns: { cycle_start: string; opens_at: string; allocation_ends_at: string }[] };
      table_allocation_candidates: { Args: { target_cycle: string }; Returns: AllocationInput[] };
      allocate_weekly_table: {
        Args: { target_cycle: string; target_market: string; members: string[]; fingerprints: string[]; table_name: string };
        Returns: string | null;
      };
      advance_table_lifecycle: { Args: Record<never, never>; Returns: number };
      my_table_history: { Args: Record<never, never>; Returns: TableHistoryRow[] };
      my_table_seats: { Args: { target_table: string }; Returns: TableSeat[] };
      my_table_overlaps: { Args: { target_table: string }; Returns: TableOverlap[] };
      leave_table: { Args: { target_table: string }; Returns: boolean };
      report_table_member: { Args: { target_table: string; target_seat: number; message: string }; Returns: boolean };
      my_table_chat: { Args: { target_table: string }; Returns: Omit<TableChatMessage, "kind">[] };
      read_table_feed: {
        Args: { target_table: string; before_at?: string; before_id?: string; page_size?: number }; Returns: TableChatMessage[];
      };
      ensure_table_day_messages: { Args: { target_table: string }; Returns: undefined };
      my_table_activity: { Args: { target_table: string }; Returns: TableActivityState[] };
      mark_table_activity: { Args: { target_table: string; expected_day: number }; Returns: boolean };
      vote_table_poll: { Args: { target_table: string; target_poll: string; option_number: number }; Returns: boolean };
      my_live_table_topic: { Args: { target_table: string }; Returns: string | null };
      claim_table_host: { Args: { target_table: string }; Returns: string | null };
      table_host_inputs: { Args: { target_table: string }; Returns: TableOverlap[] };
      finish_table_host: { Args: { target_table: string; claim: string; host_source: HostSource; host_plan: HostPlan;
        title_base: string; welcome_line: string; activity_prompts: string[]; poll_question?: string; poll_options?: string[] }; Returns: boolean };
      read_table_host: { Args: { target_table: string }; Returns: { title: string; source: HostSource; plan: unknown }[] };
      can_send_table_chat: { Args: { target_table: string }; Returns: boolean };
      move_demo_table_to_picking: { Args: { target_table: string }; Returns: boolean };
    };
    Enums: { app_role: "admin" };
    CompositeTypes: Record<never, never>;
  };
};
