import { product } from "@/product.config";
import { Brand } from "@/core/components/brand";

/** Two-column frame for sign-in and sign-up: the form, and the product's preview beside it. */
export function AuthShell({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Brand />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</div>
      </div>
      {aside && (
        <aside className="hidden flex-col justify-center gap-8 border-l bg-muted/60 px-12 py-12 lg:flex xl:px-16">
          <div className="max-w-md">
            <p className="text-2xl font-semibold tracking-tight">{product.authAside.title}</p>
            <p className="mt-2 text-muted-foreground">{product.authAside.body}</p>
          </div>
          <div className="max-w-xl">{aside}</div>
        </aside>
      )}
    </div>
  );
}
