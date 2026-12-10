import type { MemberSettings, ProfileValues } from "@/lib/validation/profile";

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
};
export type TableRow = {
  id: string; market: string; cycle_start: string; status: "forming" | "active" | "picking" | "completed" | "cancelled";
  opens_at: string; picks_open_at: string; closes_at: string; shared_overlaps: string[];
};
export type ExperienceRow = {
  id: string; title: string; description: string; city: string; venue: string; starts_at: string; price_paise: number; is_published: boolean;
};
export type ConnectionRow = { id: string; display_name: string; connected_at: string };
export type NotificationRow = {
  id: string; user_id: string; kind: "table_assigned" | "day_prompt" | "picks_open" | "mutual_match" | "booking_confirmed";
  body: string; read_at: string | null; created_at: string;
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
      experiences: Readable<ExperienceRow>;
      notifications: Readable<NotificationRow, never, Pick<NotificationRow, "read_at">>;
    };
    Views: Record<never, never>;
    Functions: {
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
      my_blocked_members: { Args: Record<never, never>; Returns: { id: string; display_name: string }[] };
      my_table_people: { Args: { target_table: string }; Returns: { display_name: string; pronouns: string | null; hometown: string | null; seat: number }[] };
    };
    Enums: { app_role: "admin" };
    CompositeTypes: Record<never, never>;
  };
};
