# Chef El-Taher Digital Menu — Security Spec

## 1. Data Invariants
1. Public customers may only **read** (`get`, `list`) restaurant branding (`/site_config`), chef photo media (`/site_media`), menu categories (`/menu_categories`), and menu items (`/menu_items`).
2. Only **verified admins** (`email_verified == true` and either primary admin email `gnfofn9gr12@gmail.com` or an existing `/admins/{uid}` record) may create, update, or delete menu items, categories, branding, or the chef photo.
3. No user may self-promote into `/admins/{uid}` — only the primary admin can manage `/admins/{uid}`.
4. Every document write must satisfy strict `hasAll` + `hasOnly` key allowlists, strict data types, `.size()` bounds on every string/list/map, `updatedBy == request.auth.uid`, and `updatedAt == request.time`.
5. Every menu item must reference a valid `categoryId` matching an existing `/menu_categories/{categoryId}` document (checked on create/update via `exists()` or `existsAfter()` so initial batch seed succeeds atomically).
6. Document IDs on all single-doc reads/writes must pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).
7. `site_media/chef_photo` strictly accepts compressed image data URIs (`^data:image/(jpeg|jpg|png|webp);base64,.+$`) capped at `<= 220000` bytes.
8. `site_config/branding` stays compact (`chefPhotoUrl` `<= 1500` chars, strictly `https://` or `/assets/`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `create` on `/menu_items/hack1`
2. Authenticated non-admin `update` on `/menu_items/margherita` changing price to `1`
3. Spoofed primary admin (`email: 'gnfofn9gr12@gmail.com'`, `email_verified: false`) `delete` on `/menu_items/margherita`
4. Non-admin `create` on `/admins/attackerUid` (`{ email: 'a@b.com', role: 'admin' }`)
5. Admin `create` on `/menu_items/shadow1` with extra ghost field `isVerified: true`
6. Admin `update` on `/menu_items/margherita` with string price `{ prices: { s: "free" } }`
7. Admin `create` on `/menu_items/neg1` with negative price `{ prices: { s: -50 } }`
8. Admin `create` on `/menu_items/orphan1` referencing non-existent `categoryId: 'does_not_exist'`
9. Admin `create` on `/menu_items/${'x'.repeat(200)}` (ID poisoning)
10. Admin `update` on `/site_config/branding` with `chefPhotoUrl: 'javascript:alert(1)'`
11. Admin `create` on `/site_media/chef_photo` with `dataUrl` exceeding `220000` bytes
12. Authenticated non-admin `list` on `/admins` (PII email exposure)
