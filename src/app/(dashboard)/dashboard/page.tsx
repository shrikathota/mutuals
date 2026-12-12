import { MemberShell } from "@/components/layout/member-shell";
import { ConnectionsPanel, ExperiencesPanel, HostPanel, NotificationsPanel, ProfileOverlaps, SectionHeading } from "@/components/layout/dashboard-panels";
import { WeeklyTable } from "@/components/tables/weekly-table";
import { requireMember } from "@/lib/auth/account";
import { readConnections, readExperiences, readNotifications, readWeeklyTable } from "@/lib/dashboard/data";
import { readHostApplication } from "@/lib/hosting/data";
import { readProfile } from "@/lib/profile/data";

export default async function Dashboard() {
  const { user, supabase } = await requireMember("dashboard");
  const [profile, weekly, notifications, experiences, connections, hosting] = await Promise.all([
    readProfile(supabase, user.id, false), readWeeklyTable(supabase, user.id), readNotifications(supabase, user.id),
    readExperiences(supabase), readConnections(supabase), readHostApplication(supabase, user.id),
  ]);
  const firstName = profile.values.name.trim().split(/\s+/)[0];
  return <MemberShell area="dashboard" active="home">
    <SectionHeading title={firstName ? `Welcome, ${firstName}` : "Welcome to Mutuals"} description="A little more in common can make the first hello easier." />
    <div className="space-y-5">
      <WeeklyTable weekly={weekly} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ProfileOverlaps interests={profile.values.interests} roots={[profile.values.city, profile.values.college, ...profile.languages].filter(Boolean)} />
        <NotificationsPanel items={notifications} />
        <ExperiencesPanel items={experiences.slice(0, 3)} preview />
        <ConnectionsPanel items={connections.slice(0, 3)} preview />
        {hosting.ready && <HostPanel status={hosting.application?.status ?? "none"} />}
      </div>
    </div>
  </MemberShell>;
}
