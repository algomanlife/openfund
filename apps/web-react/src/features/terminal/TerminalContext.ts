import { createContext, useContext } from "react";
import type { Product, Locale } from "./model";
type Context = {
  product: Product;
  locale: Locale;
  context: any;
  refresh: () => void;
  t: (fa: string, en: string) => string;
  message: (key: string) => string;
  /** every account of the signed-in trader (GET /accounts), all products */
  accounts: any[];
};
export const TerminalContext = createContext<Context>(null!);
export const useTerminal = () => useContext(TerminalContext);
