// Schema projection used by the Phase 1 account guards. Migrations own the full schema.
type Readable<Row extends Record<string, unknown>> = {
  Row: Row;
  Insert: never;
  Update: never;
  Relationships: [];
};

export type AccountDatabase = {
  public: {
    Tables: {
      profiles: Readable<{ id: string; user_id: string; onboarding_completed_at: string | null }>;
      user_roles: Readable<{ id: string; user_id: string; role: "admin" }>;
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: { app_role: "admin" };
    CompositeTypes: Record<never, never>;
  };
};
