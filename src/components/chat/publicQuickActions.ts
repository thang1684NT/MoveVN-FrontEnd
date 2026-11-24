export function hasPublicQuickActions(pathname: string) {
  return ["/", "/vehicle", "/how-it-works", "/for-owners", "/faq"].includes(pathname) || pathname.startsWith("/vehicle/");
}

export function hasConversationDockAccess(roles: readonly string[] | undefined, pathname: string) {
  const isCustomerOrOwner = roles?.some(role => role === "Customer" || role === "Owner") ?? false;
  return isCustomerOrOwner && !/^\/(admin|staff)(\/|$)/.test(pathname);
}

export type EmbeddedChat = {
  container: HTMLDivElement | null;
  active: boolean;
  dockOpen?: boolean;
  dockExpanded?: boolean;
  onClose: () => void;
  onAssistantLocaleChange?: (locale: "vi" | "en") => void;
};
