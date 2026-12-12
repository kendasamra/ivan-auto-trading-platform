import type { LucideIcon } from "lucide-react";

/**
 * Everything that makes one product different from another product built on the core.
 * Each product fills this in once, in `product.config.ts` at the project root.
 * Keep it data only (no React components) so client and server code can both import it.
 */
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown greyed out with a "Soon" tag until the feature exists. */
  soon?: boolean;
};

export type LandingFeature = { title: string; body: string };

export type ProductConfig = {
  /** Product name shown in the logo, page titles and emails. */
  name: string;
  /** Icon used in the logo mark when there is no logo image. */
  logoIcon: LucideIcon;
  /**
   * Optional logo image (a file in /public), shown in place of the icon mark.
   * width/height are the image's own pixel size; it is drawn 28px tall.
   */
  logo?: { src: string; alt: string; width: number; height: number };
  /** One-line description for search engines and link previews. */
  description: string;
  /** Where signed-in users land. */
  homePath: string;
  /**
   * Who can create an account. Must match the database setting in private.app_config
   * (the database enforces it; this only adjusts the screens).
   */
  access: { publicSignup: boolean };
  /** Main navigation in the app sidebar (Settings is added by the core). */
  nav: NavItem[];
  landing: {
    headline: string;
    subhead: string;
    primaryCta: string;
    /** Short line under the buttons, e.g. who it is for. Optional. */
    note?: string;
    features: LandingFeature[];
  };
  /** Line shown beside the sign-in and sign-up forms on large screens. */
  authAside: { title: string; body: string };
  /** Text in the "create your organization" step. */
  onboarding: { orgNameLabel: string; orgNamePlaceholder: string };
};
