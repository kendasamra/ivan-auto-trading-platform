# Core module

The industry-neutral foundation every product is built on. **Nothing in `core/` may mention a
specific industry or import from `modules/` or `app/`**: ESLint enforces this.

| Folder | What it provides |
| --- | --- |
| `auth/` | Sign-up, sign-in, sign-out, current user (`session.ts`), login/sign-up forms |
| `orgs/` | Organizations, roles (owner/admin/member), invites, onboarding, settings screens |
| `shell/` | App chrome: sidebar navigation, organization switcher, user menu |
| `marketing/` | Public landing page (copy comes from `product.config.ts`) |
| `supabase/` | Supabase clients for the browser, the server and `proxy.ts` |
| `ui/` | Design-system components (shadcn/ui style) |
| `components/` | Shared pieces: brand mark, theme toggle, form helpers |
| `metrics/` | History engine: trend charts, sparklines, metrics list and detail screens |
| `alerts/` | Alerts engine: rule form, rule list, alerts screen, server actions |
| `notifications/` | Notification bell in the top bar (live updates) |
| `import/` | Spreadsheet import: CSV/XLSX parsing, column matching, preview and validation |
| `config.ts` | The `ProductConfig` type each product fills in |

Database: the core tables live in `supabase/migrations/` (every file marked `CORE migration`).

## Public sign-up or invite-only
Set in two places that must agree:
1. `product.config.ts` → `access.publicSignup` (adjusts the screens).
2. The database, which enforces it for every client:
   ```sql
   update private.app_config set public_signup = false where id;   -- invite-only
   insert into private.signup_allowlist (email, note) values ('owner@example.com', 'first owner');
   ```
In invite-only mode only allowlisted emails and emails with an open invite can create an account.

## History engine
Track any number over time. From server code (or a background job):
```ts
await supabase.rpc("record_metric", {
  p_org: orgId, p_key: "part:GRM155R71C104KA88D:total_stock", p_label: "GRM155… total stock",
  p_value: 1248500, p_unit: "units", p_subject_type: "part", p_subject_id: "GRM155R71C104KA88D",
});
```
The metric is created on first use. `metric_series(metric, days, 'day'|'hour')` returns chart-ready buckets,
and `<TrendChart>` / `<Sparkline>` draw them. Screens: `/metrics`, `/metrics/[id]`.

## Alerts engine
Rules live in `alert_rules` (below, above, drops by %, rises by % over N days; cooldown; who gets notified;
channels). The database evaluates them on every new value, fires only when a condition is newly crossed,
writes `alert_events` and per-user `notifications` (shown live in the bell), and queues email/SMS in
`notification_deliveries` for a sender job. Screens: `/alerts`, plus "New alert" on each metric page.

**Not built yet:** the email/SMS sender. Deliveries wait in the queue as `pending` until a provider
(e.g. Resend for email, Twilio for SMS) is connected.

## Spreadsheet import
`<SpreadsheetImport fields={[...]} onImport={serverAction} />` reads a CSV or XLSX file in the browser,
finds the header row, matches columns by name and aliases, converts numbers ($1,234.50, (12.5)) and dates
(ISO, US m/d/y, Excel serial numbers), previews the result, and sends only valid rows to your server action.
First use: "Import history" on each metric page (`core/metrics/import-actions.ts`).

## Table privileges
Every table's grants are explicit (see `core_table_grants`), because Supabase projects differ in their
defaults. Any new table, core or product, must grant its own privileges in its migration.

Planned core additions (built when the first product needs them, kept generic):
- **AI agent framework**: chat + voice, pluggable tools, per-organization usage limits.

## Keeping products in sync with the core
`core-template` is the source of truth. When a product improves something generic, move that change into
`core-template/core` (and any new `CORE migration`), then copy `core/` into the other products.
Product files (`product.config.ts`, `modules/`, `app/` wiring, product migrations) are never copied back.

## Starting a new product on the core
1. Copy `core-template` (everything except `node_modules/` and `.next/`), then replace `modules/example`.
2. Create a new Supabase project and apply the `CORE migration` files.
3. Rewrite `product.config.ts` (name, logo, landing copy, navigation).
4. Add `modules/<industry>/` and wire its pages in `app/`.
5. Put the new project's URL and publishable key in `.env.local` and regenerate `db/database.types.ts`.
