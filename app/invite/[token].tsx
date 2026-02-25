import { useEffect } from "react";
import {
  useLocalSearchParams,
  useRootNavigationState,
  useRouter,
} from "expo-router";

import LoadingIndicator from "@/components/LoadingIndicator";
import { Center } from "@/components/ui/center";
import { savePendingProjectInviteToken } from "@/utils/projectInviteTokenStorage";

const normalizeInviteToken = (
  token: string | string[] | undefined,
): string | null => {
  const rawToken = Array.isArray(token) ? token[0] : token;

  if (!rawToken) {
    return null;
  }

  const normalizedToken = decodeURIComponent(rawToken).trim();

  return normalizedToken.length > 0 ? normalizedToken : null;
};

const InviteTokenScreen = () => {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const { token } = useLocalSearchParams<{ token?: string | string[] }>();

  useEffect(() => {
    if (!rootNavigationState?.key) {
      return;
    }

    const normalizedToken = normalizeInviteToken(token);

    if (normalizedToken) {
      savePendingProjectInviteToken(normalizedToken);
    }

    // Always route to project bootstrap. RouteGuard will handle unauthenticated users.
    router.replace("/project");
  }, [rootNavigationState?.key, router, token]);

  return (
    <Center className="flex-1">
      <LoadingIndicator mode="light" />
    </Center>
  );
};

export default InviteTokenScreen;
