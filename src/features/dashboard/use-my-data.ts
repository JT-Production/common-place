"use client";
import { useMemo } from "react";
import { useSession } from "@/stores/session-store";
import { useActivity } from "@/stores/activity-store";
import { useSaved } from "@/stores/saved-store";
import { myContributions } from "@/mocks/contributions";
import { raisesService } from "@/services/raises.service";
import { raises } from "@/mocks/raises";

/** Everything the member dashboard needs, combining mock data with locally-recorded demo activity. */
export function useMyData() {
  const user = useSession((s) => s.user);
  const local = useActivity((s) => s.contributions);
  const savedIds = useSaved((s) => s.ids);
  const following = useSaved((s) => s.following);

  return useMemo(() => {
    const myRaises = user?.creatorId ? raisesService.byCreator(user.creatorId, true) : [];
    const contributions = [...local, ...(user?.newAccount ? [] : myContributions)].map((c) => ({
      ...c,
      raise: raises.find((r) => r.id === c.raiseId)!,
    }));
    const saved = savedIds.map((id) => raisesService.getByIdSync(id)).filter((r): r is NonNullable<typeof r> => !!r);
    return { user, myRaises, contributions, savedIds, following, saved };
  }, [user, local, savedIds, following]);
}
