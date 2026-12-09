import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/data";
import { levelToRating } from "@/lib/rating";

/** The stored level rating, falling back to the learner's onboarding level. */
export function useLearnerRating(): number {
  const { data: profile } = useQuery(profileQuery);
  const { data } = useQuery({
    queryKey: ["learner-rating"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return null;
      const { data, error } = await supabase.from("player_ratings").select("rating").eq("user_id", auth.user.id).maybeSingle();
      if (error) throw error;
      return data?.rating ?? null;
    },
  });
  return data ?? levelToRating(profile?.proficiency);
}
