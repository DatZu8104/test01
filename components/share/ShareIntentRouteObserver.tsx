import { useEffect, useRef } from "react";

import { usePathname, useRouter } from "expo-router";
import { useShareIntentContext } from "expo-share-intent";

const SHARE_INTAKE_PATH = "/share-intake";
const SHARE_ANNOTATE_PATH = "/share-annotate";

const ShareIntentRouteObserver = (): null => {
  const { hasShareIntent, isReady } = useShareIntentContext();
  const pathname = usePathname();
  const router = useRouter();
  const hasHandledCurrentIntentRef = useRef(false);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    if (!hasShareIntent) {
      hasHandledCurrentIntentRef.current = false;
      return;
    }

    const isOnShareFlowScreen =
      pathname === SHARE_INTAKE_PATH || pathname === SHARE_ANNOTATE_PATH;

    if (!isOnShareFlowScreen && !hasHandledCurrentIntentRef.current) {
      hasHandledCurrentIntentRef.current = true;
      router.replace(SHARE_INTAKE_PATH);
    }
  }, [hasShareIntent, isReady, pathname, router]);

  return null;
};

export default ShareIntentRouteObserver;
