import { useQuery } from "@tanstack/react-query";
import { photoQuery, profileQuery } from "@/components/dashboard/data";

/** The student's own uploaded profile photo, or null while they still use the default cartoons. */
export function useProfilePhoto(userId: string): string | null {
  const { data: profile } = useQuery(profileQuery(userId));
  const { data: url } = useQuery(photoQuery(userId, profile?.photo_updated_at));
  return profile?.photo_updated_at ? (url ?? null) : null;
}
