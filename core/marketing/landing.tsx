import Link from "next/link";
import { product } from "@/product.config";
import { Brand } from "@/core/components/brand";
import { Button } from "@/core/ui/button";
import { ThemeToggle } from "@/core/components/theme-toggle";

/**
 * Public landing page. Copy comes from product.config.ts; `hero` is the product's own preview
 * (passed in from app/page.tsx so the core never depends on a module).
 */
export function Landing({ hero }: { hero?: React.ReactNode }) {
  const { landing } = product;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Brand />
        <nav className="flex items-center gap-1">
          <ThemeToggle />
          <Button variant="ghost" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
          {product.access.publicSignup && (
            <Button asChild>
              <Link href="/signup">Get started</Link>
            </Button>
          )}
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pt-10 pb-20 lg:grid-cols-12 lg:gap-10 lg:pt-20">
          <div className="lg:col-span-5">
            <h1 className="text-4xl leading-[1.08] font-semibold tracking-[-0.02em] sm:text-5xl">{landing.headline}</h1>
            <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-pretty text-muted-foreground">{landing.subhead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {product.access.publicSignup && (
                <Button size="lg" asChild>
                  <Link href="/signup">{landing.primaryCta}</Link>
                </Button>
              )}
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
            {landing.note && <p className="mt-5 text-sm text-muted-foreground">{landing.note}</p>}
          </div>
          {hero && <div className="lg:col-span-7">{hero}</div>}
        </section>

        <section className="border-t bg-card/60">
          <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-8 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
            {landing.features.map((f) => (
              <div key={f.title} className="border-t-2 border-foreground/80 pt-4">
                <h2 className="font-medium">{f.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 text-sm text-muted-foreground">
          <span>{product.name}</span>
          <Link href="/login" className="hover:text-foreground">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  );
}
