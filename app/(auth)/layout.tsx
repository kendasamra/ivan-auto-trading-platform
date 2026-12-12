import { AuthShell } from "@/core/auth/auth-shell";
import { TradingPreview } from "@/modules/trading/preview";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell aside={<TradingPreview />}>{children}</AuthShell>;
}
