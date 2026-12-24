import { useRouter } from "next/navigation";

/** One step back to where the user came from. `fallback` is for screens opened directly, like from a push message. */
export function useGoBack(fallback: string): () => void {
  const router = useRouter();
  return () => {
    // canGoBack is false when the page before was another site, like the payment page. Old browsers do not have it.
    const { navigation } = window as { navigation?: { canGoBack: boolean } };
    const canGoBack = navigation?.canGoBack ?? window.history.length > 1;
    if (canGoBack) router.back();
    // Not push, or the next step back would lead here again.
    else router.replace(fallback);
  };
}
