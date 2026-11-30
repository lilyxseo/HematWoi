import { createContext, useContext } from "react";

export const ModeContext = createContext(null);
export function useOptionalMode() {
  return useContext(ModeContext);
}
