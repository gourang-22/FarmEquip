# FarmEquip handover

Phase 3 runs locally in the Next.js application. Use npm run dev and open /login to enter either demo role. Switch roles in the portal sidebar to share one marketplace. Signing out and starting another session creates a separate marketplace.

- src/lib/demo.ts signs the role, expiry and marketplace scope. src/lib/farmer/demo-store.ts verifies the cookie and sets transaction-local database identity before invoking an RPC. Keep client input out of identity and scope selection.
- demo/fixtures.sql creates the sample marketplace. demo/owner.sql extends the local schema, maps the signed session to its sample owner, and implements owner operations. Keep these fixtures and simulated business dates in the demo database.
- Farmer and owner views share farm.equipment, farm.bookings, farm.calendar, farm.images and farm.reviews. Preserve the unique equipment/day key, immutable booking quotes in integer paise and completed-rental review eligibility.
- src/app/owner/actions.ts validates owner mutations. src/components/owner implements the workspace and listing wizard. src/lib/owner/model.ts calculates earnings from completed quotes and utilization from rentable equipment-days.
- A simulated handover or return advances the session's effective business date for both roles. An existing demo keeps its original expiry when switching roles.
- Uploaded images are decoded and re-encoded by the local image route. Keep reads scoped to the signed session and avoid shared HTTP caching.
- Run npm test, npm run typecheck, npm run lint and npm run build. Run npm run test:e2e against the production build. Playwright supports PLAYWRIGHT_CHANNEL=chrome for installed Chrome.
- Production onboarding, identity-to-business authorization, durable object storage, distributed booking verification and deployment require a separate integration phase.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
