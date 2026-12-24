<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Catalog and order pricing live in `src/lib/catalog.ts`; the server recomputes totals from it in `src/lib/orders.functions.ts`. Why: prices sent by the browser are never trusted.
- Order requests are inserted only from server code with the admin client; `order_requests` has no anon/authenticated access. Why: visitors must never read other people's contacts.
- The site is dark-only: `:root` in `src/styles.css` holds the single theme. Why: the brand look is night photography; no light variant exists.
- Keep verbatim web-font licenses and their upstream sources in `public/fonts/licenses/`, with license tests in `src/test/font-licenses.test.ts`. Why: font usage rights remain auditable alongside the shipped site.
- Scroll reveals use the CSS `reveal` utility (scroll-driven animation), not JS observers. Why: content stays visible without JS and under reduced motion.
- Scroll-scrubbed pinned scenes (`cine-story.tsx`) use one rAF scroll handler that writes inline styles through refs, mount only after hydration and never under reduced motion; a static version renders otherwise. Why: scrubbing must work in every browser while content stays readable without JS.

- Order captcha uses a short-lived encrypted challenge; its UUID is the order primary key, so replay cannot insert or notify twice. Why: anti-bot checks and duplicate rejection must hold on the server.
- Telegram conversations use a secret-verified public webhook and a transactional database transition with update IDs; session state never lives in server memory. Why: retries and server restarts must not duplicate saved applications or mix chats.
- The Telegram captcha example is derived from the secret, chat and update ID, and request data is purged by an hourly database job. Why: no dialog state in server memory, and the retention period the owner chose must hold without manual work.
- Telegram consent changes use the additive consent RPC, immutable acceptance records and a claimed reminder queue; `APPROVED_DOCUMENT_VERSION` in `src/lib/telegram-consent.ts` switches the consent flow on or off. Why: the published legacy bot must keep working, and uncertain Telegram deliveries must not be retried into duplicate reminders.
- MAX conversations use separate max_* storage and user-keyed update IDs; the token is read only from MAX_BOT_TOKEN. Why: Telegram and MAX identities must never mix, and webhook retries must remain idempotent.
