import { LeaderboardView } from "@/components/LeaderboardView";
import { fetchLeaderboard, isSupabaseConfigured } from "@/lib/supabase";

export const revalidate = 30;

export default async function LeaderboardPage() {
  const players = await fetchLeaderboard();
  return <LeaderboardView players={players} isSupabaseConfigured={isSupabaseConfigured} />;
}
