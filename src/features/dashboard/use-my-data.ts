"use client";
import { useMemo } from "react";
import { useSession } from "@/stores/session-store";
import { useActivity } from "@/stores/activity-store";
import { useSaved } from "@/stores/saved-store";
import { myContributions } from "@/mocks/contributions";
import { raisesService } from "@/services/raises.service";
import { raises } from "@/mocks/raises";
import { BACKEND } from "@/config/backend";
import { useCreatorRaises, useRaisesByIds } from "@/features/raises/use-raises";

/**
 * Everything the member dashboard needs.
 * - Real-DB mode: the member's own Raises (all statuses) and saved Raises come from Supabase; contributions
 *   arrive with payments in Phase 4, so the list is empty until then.
 * - Demo: mock data combined with locally-recorded demo activity.
 */
export function useMyData() {
  const user = useSession((s) => s.user);
  const local = useActivity((s) => s.contributions);
  const savedIds = useSaved((s) => s.ids);
  const following = useSaved((s) => s.following);
  const live = useCreatorRaises(BACKEND ? user?.id : undefined, true);
  const liveSaved = useRaisesByIds(savedIds);

  return useMemo(() => {
    if (BACKEND)
      return {
        user,
        myRaises: live.raises,
        myRaisesReady: live.ready,
        contributions: [] as ((typeof myContributions)[number] & { raise: (typeof raises)[number] })[],
        savedIds,
        following,
        saved: liveSaved,
      };
    const myRaises = user?.creatorId ? raisesService.byCreator(user.creatorId, true) : [];
    const contributions = [...local, ...(user?.newAccount ? [] : myContributions)].map((c) => ({
      ...c,
      raise: raises.find((r) => r.id === c.raiseId)!,
    }));
    const saved = savedIds.map((id) => raisesService.getByIdSync(id)).filter((r): r is NonNullable<typeof r> => !!r);
    return { user, myRaises, myRaisesReady: true, contributions, savedIds, following, saved };
  }, [user, local, savedIds, following, live.raises, live.ready, liveSaved]);
}
