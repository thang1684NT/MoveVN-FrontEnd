import { createContext, useContext } from "react";

export const AuthModalContext = createContext<{ onClose: () => void; returnTo: string | null } | null>(null);
export const useAuthModal = () => useContext(AuthModalContext);
