export function hasPublicQuickActions(pathname: string) {
  return ["/", "/vehicle", "/how-it-works", "/for-owners", "/faq"].includes(pathname) || pathname.startsWith("/vehicle/");
}

export type EmbeddedChat = {
  container: HTMLDivElement | null;
  active: boolean;
  dockOpen?: boolean;
  dockExpanded?: boolean;
  onClose: () => void;
};
