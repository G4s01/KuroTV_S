# AGENTS.md — Architettura, Regole & Linee Guida per KuroTV_S

Questo documento definisce le regole architetturali, i vincoli di dominio, gli standard di sicurezza e le procedure operative per **KuroTV_S** (backend di sincronizzazione self-hosted su Cloudflare Workers + Hono + D1, OLED Web Console e SDK `@kurotv/common`).

---

## 1. Architettura & Stack

- **Runtime Backend**: Cloudflare Workers + [Hono](https://hono.dev/) (`src/worker/index.ts`, `src/worker/routes/*`, `src/worker/middleware/auth.ts`).
- **Runtime Self-Hosted Docker**: Node.js 24 LTS + `@hono/node-server` + `node:sqlite` (`src/server/*`, `Dockerfile`, `compose.yaml`), che riusa integralmente `app` da `src/worker/index.ts` tramite adapter `D1Database`, runner migrazioni e static SPA fallback senza introdurre dipendenze `node:*` dentro `src/worker/*`.
- **Database**: Cloudflare D1 (SQLite serverless) con migrazioni incrementali in `migrations/` e bootstrap idempotente `ensureSchema()` in `src/worker/schema.ts`.
- **Web Console Dual-Theme (OLED Dark & High-Contrast Light)**: React 19 + TypeScript + Vite (`src/client/*`), servita tramite Workers Static Assets (`ASSETS` binding, `run_worker_first: ["/api/*"]`, `not_found_handling: "single-page-application"`). Doppio tema controllato via CSS custom properties `--ks-*` (`index.html`, `src/client/theme.ts`, `ThemeProvider`, `ThemeToggle.tsx`), tipografia monospace uppercase, routing URL persistente su 6 tab (`/library`, `/profiles`, `/devices`, `/mal`, `/settings`, `/backup`) e 5 sub-tab libreria via History API (`src/client/router.ts`), viste modulari (`src/client/views/Dashboard/{library,mal,settings}/*`), callback OAuth `/mal-callback` (`src/client/malOAuth.ts`, `src/client/views/Dashboard/MalView.tsx`) e modali di conferma in-app (`ConfirmModal.tsx`).
- **Client SDK & Temi Condivisi**: `@kurotv/common` (`https://github.com/G4s01/KuroTV_C.git`, subpath `@kurotv/common/sync` e `@kurotv/common/themes`) — puro TypeScript con zero dipendenze runtime, compatibile con Hermes, React Native MMKV, Android TV, Node.js e browser. **Vietato** importare moduli `node:*` in `src/worker/*` (e nel pacchetto condiviso `@kurotv/common`).

---

## 2. Regole Cloudflare Workers, D1 & Configurazione

1. **Zero Hardcoded Secrets & Zero `database_id` Statico**:
   - È tassativamente vietato inserire segreti, token o credenziali applicative (inclusi segreti Master, admin o client/app secret MyAnimeList) nel codice sorgente o in `wrangler.jsonc`.
   - `wrangler.jsonc` mantiene il binding dinamico `"binding": "DB"`, `"database_name": "kurosync-db"`, `"migrations_dir": "migrations"` senza `database_id` hardcoded (supporto fork & Deploy Button).
   - Mantenere `observability.enabled: true` e `observability.traces.enabled: true` in `wrangler.jsonc`.
   - Dopo qualsiasi modifica ai binding in `wrangler.jsonc`, rigenerare i tipi con `npm run cf-typegen` (`wrangler types`).

2. **Allineamento Obbligatorio Migrazioni D1 & `schema.ts`**:
   - Ogni modifica allo schema D1 deve avere sia una migrazione esplicita in `migrations/000X_*.sql` sia il corrispondente aggiornamento in `INIT_SCHEMA_SQL` e nei tipi di `src/worker/schema.ts`.
   - Quando si ricostruisce una tabella SQLite per modificare vincoli `CHECK` (es. `tombstones` in `0003_mal_auth.sql`), preservare sempre tutte le colonne esistenti (`deleted_at`, `server_deleted_at`), copiare i dati prima di `DROP TABLE` + `ALTER TABLE ... RENAME TO ...` e ricreare tutti gli indici.
   - **Prima del deploy**, verificare e applicare sempre le migrazioni su D1 locale (`npx wrangler d1 migrations apply DB --local`) e remoto (`npx wrangler d1 migrations apply DB --remote`). Il comando `npm run deploy` esegue prima `wrangler d1 migrations apply DB --remote` e poi `wrangler deploy`.

3. **Compliance Cloudflare Free Tier (`db.batch <= 50`)**:
   - Ogni `c.env.DB.batch(...)` in `sync.ts`, `backup.ts` e `admin.ts` deve rispettare il chunking `<= 50` statement per invocazione.
   - Preservare i task di manutenzione automatica in `src/worker/maintenance.ts`: purge dei tombstones più vecchi di 90 giorni (`purgeOldTombstones`) e dei codici di pairing scaduti/consumati oltre le 24 ore (`purgeExpiredPairingCodes`), nonché gli endpoint admin manuali/diagnostici in `src/worker/routes/admin.ts` (`GET /api/admin/stats`, `POST /api/admin/maintenance`, `DELETE /api/admin/tombstones`, riservati alle sessioni `device_type = 'web'`).

4. **Sicurezza & Crittografia Web Crypto**:
   - Autenticazione Master via `SYNC_ADMIN_SECRET` (se configurato) oppure PBKDF2-SHA256 (100.000 iterazioni, salt random 16 byte in `instance_config`), con confronto timing-safe (`crypto.subtle.timingSafeEqual`).
   - La Recovery Key per reset password (`recovery_hash` / `recovery_salt` in `instance_config`, migrazione `0004_recovery_key.sql`) usa lo stesso PBKDF2-SHA256 normalizzato (`KURO-XXXX-...`), ruota ad ogni reset o rigenerazione, e il cambio/reset password revoca solo le (altre) sessioni `web` lasciando collegati `mobile` e `tv`.
   - I token dispositivo vengono salvati esclusivamente come hash SHA-256 (`devices.token_hash`).
   - I token QR monouso (`/api/auth/qr-token` -> `/api/auth/exchange`) e i codici pairing TV (`/api/pair/*`) devono essere consumati atomicamente (`UPDATE ... WHERE status = 'approved'`).

---

## 3. Regole di Dominio & Protocollo KuroSync

1. **Isolamento Stretto per `profile_id` & Gestione Profili/Accessi**:
   - Tutte le tabelle dati utente (`favorites`, `continue_watching`, `watch_history`, `watch_progress`, `shared_settings`, `mal_auth`, `tombstones`) sono isolate per `profile_id` con `ON DELETE CASCADE` verso `profiles(id)` e rimozione esplicita nel batch atomico di `DELETE /api/profiles/:id` (`src/worker/routes/profiles.ts`).
   - La creazione profili (`POST /api/profiles`) e la gestione degli accessi/dispositivi (`GET /api/devices` con filtri opzionali `profileId` e `deviceType`, metadati `profile_name`, `is_current` e `currentDeviceId`, `PUT/PATCH /api/devices/:id` incluso rename e riassegnazione `profileId` per `mobile`/`tv`, `DELETE /api/devices/:id`, `DELETE /api/devices/revoked`, `POST /api/devices/revoke-web`) sono esposte sia al pannello web sia alle app tramite `@kurotv/common/sync` (`createProfile`, `updateProfile`, `deleteProfile`, `listDevices`, `updateDevice`, `revokeDevice`, `deleteDevicePermanently`, `purgeRevokedDevices`, `revokeWebSessions`). I profili non utilizzano PIN (`pin_hash` resta inutilizzato/null).
   - Gli endpoint diagnostici/manutenzione `/api/admin/*` (`GET /api/admin/stats`, `POST /api/admin/maintenance`, `DELETE /api/admin/tombstones`) sono esposti su `@kurotv/common/sync` (`getAdminStats`, `runAdminMaintenance`, `clearTombstones`) ma protetti in `src/worker/routes/admin.ts` con blocco `403` per qualunque sessione diversa da `device_type = 'web'`.
   - L'override del profilo via `X-Profile-Id`, `?profileId=` o `body.profileId` sulle rotte dati è consentito esclusivamente alle sessioni `device_type = 'web'` e solo per ID profilo validi esistenti; per dispositivi `mobile`/`tv` fa fede unicamente il `profile_id` associato al token dispositivo. Non fidarsi mai di campi `profileId` annidati nei payload entità (es. `malAuth.profileId`).
   - Gli endpoint `/api/mal/*` (`src/worker/routes/mal.ts`) espongono la lista multi-profilo `GET /api/mal/accounts` solo a sessioni `device_type = 'web'` (filtrata al proprio profilo per `mobile`/`tv`) senza mai includere `access_token` o `refresh_token`, e respingono con `403` ogni operazione cross-profilo da client non-web.

2. **Regole Specifiche MyAnimeList (`malAuth` & `sharedSettings.malSettings`)**:
   - **Scope `malAuth` (credenziali)**: `malAuth` (`mal_auth` + tombstone `'mal_auth'`) sincronizza e salva **SOLO** lo stato/credenziali auth OAuth MAL (`clientId`, `accessToken`, `refreshToken`, `expiresAt`, `tokenType`, `username`, `userId`, `picture`, `updatedAt`).
   - **Scope `sharedSettings.malSettings` (preferenze app)**: le preferenze di sincronizzazione MAL delle app (`autoSyncMode`, `autoSyncOnComplete`, `watchingThresholdEnabled`, `watchingThresholdEpisodes`, `audioPreference`) vengono sincronizzate per profilo tramite la chiave `sharedSettings.malSettings` (`shared_settings`), normalizzata sia lato SDK (`normalizeMalSettings` in `@kurotv/common/sync`) sia lato server (`sync.ts` e `backup.ts`). **MAI** sincronizzare o salvare liste MAL (`MAL_LIST_CACHE`), cache episodi, highwater locale (`MAL_WATCHED_HIGHWATER`), mapping ID (`MAL_ID_MAP`), anime ignorati o coda update (`MAL_PENDING_UPDATES`).
   - **Validazione push**: se `malAuth` è presente (diverso da `null`/`undefined`) in `POST /api/sync/push`, validare che `clientId`, `accessToken` e `refreshToken` siano stringhe non vuote (`400` se non valide). `malAuth: null` nel push va ignorato senza errore (le cancellazioni passano da `deletions`).
   - **Capability Detection in `GET /api/sync/pull`**: la chiave `malAuth` deve essere **SEMPRE** presente dentro `deltas` (`MalAuthSyncRecord | null`), così `KuroTV_M` rileva automaticamente la capability del server tramite `'malAuth' in remotePull.deltas`. `malAuth: null` indica assenza o nessuna modifica dopo `since` (non una cancellazione) — in `mergeLocalAndRemote()` un `remote.deltas.malAuth === null` preserva il `local.malAuth` esistente se non è presente un tombstone dominante.
   - **LWW & Tombstones `mal_auth`**:
     - `POST /api/sync/push` risolve LWW con `incoming.updatedAt >= existing.updated_at` e blocca i push con `itemUpdatedAt <= tombstone.deleted_at`.
     - Il tombstone `'mal_auth'` viene invalidato solo quando arriva un `malAuth` legittimo con `updatedAt > tombstone.deleted_at` (re-login).
     - `deletions` accetta `type === 'mal_auth'` (default `key = 'default'`), elimina la riga `mal_auth` solo se `updated_at <= deletedAt` e registra il tombstone con `deleted_at` e `server_deleted_at`.
     - `mergeLocalAndRemote()` in `@kurotv/common/sync` gestisce la dominanza di `'mal_auth:default'` e `'mal_auth:malAuth'` e LWW su `malAuth.updatedAt`.
   - **Gestione Web Panel & OAuth PKCE (`/api/mal/*`)**:
     - L'associazione diretta dal pannello web (`MalView.tsx` + `/mal-callback`) usa PKCE `plain` senza `client_secret` (compatibile con `App Type: Android` o `other` su `myanimelist.net/apiconfig` e URL redirect dinamico `<window.location.origin>/mal-callback`).
     - `POST /api/mal/oauth/exchange` e `POST /api/mal/accounts/:profileId/refresh` eseguono le chiamate verso `myanimelist.net/v1/oauth2/token` e `api.myanimelist.net/v2/users/@me` lato Worker (evitando CORS browser) e invalidano eventuali tombstones `'mal_auth'` al login.
     - `DELETE /api/mal/accounts/:profileId` rimuove `mal_auth` e scrive il tombstone `'mal_auth'` (`key = 'default'`) per propagare il logout verso `KuroTV_M`.
     - In `App.tsx`, il callback `/mal-callback` non deve essere annullato dal cleanup di `useEffect` quando la URL viene ripulita con `replaceState('/mal')` (`pendingMalCallbackSearch` + `isMountedRef`), lasciando l'utente sulla sezione `MYANIMELIST` anche in caso di reload successivo.

3. **Doppio Clock: Logico Client vs Cursore di Replica Server**:
   - LWW e dominanza tombstones usano il timestamp logico client (`updated_at` / `deleted_at`).
   - Le query delta `GET /api/sync/pull?since=...` usano il cursore di replica server (`server_updated_at > since` / `server_deleted_at > since`, con fallback `OR updated_at > since` / `OR deleted_at > since`) calcolato via `computeServerTimestamp(now, clientTime)`, garantendo che modifiche/cancellazioni effettuate offline con clock precedente all'ultimo `serverTime` vengano comunque propagate agli altri dispositivi.

4. **Backup & Ripristino (`/api/sync/export`, `/api/sync/import`)**:
   - Mantenere retrocompatibilità negli import di backup legacy che non includono `malAuth`.
   - Gestire il ripristino sia dei record `malAuth` sia dei tombstones `'mal_auth'`.

---

## 4. Stile, Dual-Theme, CAPS LOCK & Icone della Web Console

1. **Dual-Theme OLED Dark / Light Alto Contrasto**:
   - Mantenere i token basati su CSS custom properties `--ks-*` in `index.html` e `src/client/theme.ts` (`themeVars` e alias retrocompatibile `oledTheme`, `FONT_MONO`): Dark OLED (`data-theme="dark"`, pitch-black `#000000`, card `#0D0D0D`, superfici `#121212`, bordi `#262626`, accento `#E50914`) e Chiaro Alto Contrasto (`data-theme="light"`, `#F4F4F5`, card `#FFFFFF`, superfici `#E4E4E7`, bordi `#A1A1AA`, testo `#09090B`, accento `#C80711`).
   - Persistenza tema in `localStorage` (`'kurosync-theme'`), script inline anti-FOUC in `index.html`, switch tramite `ThemeProvider` / `ThemeToggle.tsx` e calcolo leggibilità badge avatar via `getContrastTextColor`.
   - Usare sempre `ConfirmModal.tsx` al posto di `window.confirm`/`alert` nativi.

2. **Tutta la UI in CAPS LOCK (Regola Strettissima)**:
   - L'intera Web Console (pagine, tab, titoli, `<title>` in `index.html`, label, `<option>`, placeholder, tooltip `title`, `aria-label`, banner di stato, errori, date formattate `.toUpperCase()`, modali di conferma e testi di guida) **DEVE essere scritta e renderizzata in CAPS LOCK**.
   - `index.html` applica `text-transform: uppercase` su `html, body, input, button, select, option, textarea` e `::placeholder`; inoltre **tutti i copy sorgente e i messaggi runtime/fallback in JSX/TS vanno scritti direttamente in MAIUSCOLO** (necessario per `<option>` nativi, attributi `title`/`aria-label` e coerenza dei testi copiabili/screen reader).
   - **Vietato** aggiungere `textTransform: 'none'` nei componenti UI.
   - **Eccezione `.raw-token` (solo valori tecnici case-sensitive)**: la classe `.raw-token` (definita in `index.html` insieme a `input[type="password"]`, `.code-preview` e `.raw-token::placeholder`) va riservata esclusivamente a stringhe tecniche che non devono subire alterazioni CSS in visualizzazione o inserimento: URL di redirect OAuth (`webRedirectUri`, `MAL_MOBILE_REDIRECT_URI`), `Homepage URL` (`webOrigin`), descrizione campione MAL (`MAL_SAMPLE_DESCRIPTION`), input/anteprima `Client ID` MAL e deep link QR (`DevicesView.tsx`). Non applicare `.raw-token` a username UI, nomi profilo, banner o istruzioni testuali.

3. **Icone Colorate Semantiche & Logo MyAnimeList (`MalIcon`)**:
   - Usare icone SVG da `src/client/components/Icons.tsx` facendo riferimento ai token semantici di `themeVars.colors.*` / `oledTheme.colors.*` (così i colori si adattano automaticamente sia al tema OLED Dark sia al tema Chiaro ad Alto Contrasto):
     - `primary` (`#E50914` dark / `#C80711` light): primario KuroTV, Android TV, `LIBRERIA`, `CONTINUE WATCHING` (`PlayIcon`), errori/elementi attivi.
     - `info` (`#3B82F6` dark / `#1D4ED8` light): `PROFILI` (`UserIcon`), `WATCH HISTORY` (`ClockIcon`), smartphone QR (`QrIcon`), link/modifica/copia (`LinkIcon`, `EditIcon`, `CopyIcon`, `ExternalLinkIcon`).
     - `success` (`#10B981` dark / `#047857` light): `DISPOSITIVI` (`TvIcon`), `PROGRESSI` (`CheckIcon`), stati connessi/validi, aggiornamenti, export backup.
     - `warning` (`#F59E0B` dark / `#B45309` light): `IMPOSTAZIONI`, `BACKUP` (`DownloadIcon`, `UploadIcon`), `RICERCHE` (`SearchIcon`), chiavi (`KeyIcon`), guide (`HelpCircleIcon`), avvisi/token scaduti.
     - `pink` (`#EC4899` dark / `#BE185D` light): `FAVORITES` (`HeartIcon`).
     - `error` (`#EF4444` dark / `#B91C1C` light): logout (`LogOutIcon`), avvisi critici, sblocco tombstones ed eliminazioni su pulsanti `ghost`.
   - **Icona ufficiale MyAnimeList (`MalIcon`)**: usare `<MalIcon />` (cerchio `#2E51A2` con monogramma bianco `#FFFFFF`, allineato a `KuroTV_M`) nella tab `MYANIMELIST` (`App.tsx`), nell'header/guida/fallback avatar di `MalView.tsx` e nello strip stato MAL di `ProfilesView.tsx`.
   - **Contrasto pulsanti & Accessibilità**:
     - Sui pulsanti `Button` con `variant="danger"` (sfondo hover `#DC2626` con testo `#FFFFFF`) lasciare `color="currentColor"` sulle icone anziché forzare `#EF4444`; sui pulsanti `variant="primary"` rossi preferire icone chiare (`currentColor`) invece di `MalIcon` blu su rosso.
     - Aggiungere `aria-hidden="true"` a tutte le icone SVG decorative dentro pulsanti, tab e intestazioni già etichettati, mantenendo `aria-label` coerenti col testo visibile in CAPS LOCK e preservando gli indicatori `:focus-visible` (`index.html`).

4. **Routing URL, Persistenza al Reload & Navigazione (`src/client/router.ts`)**:
   - Le sezioni principali (`LIBRERIA` -> `/library` o `/`, `PROFILI` -> `/profiles`, `DISPOSITIVI` -> `/devices`, `MYANIMELIST` -> `/mal`, `IMPOSTAZIONI` -> `/settings`, `BACKUP` -> `/backup`) e le sub-sezioni di libreria (`CONTINUE WATCHING` -> `/library`, `FAVORITES` -> `/library/favorites`, `WATCH HISTORY` -> `/library/history`, `PROGRESSI` -> `/library/progress`, `RICERCHE` -> `/library/searches`) devono restare sincronizzate con `window.location.pathname` tramite `src/client/router.ts` (`parseAppRoute`, `getDashboardTabPath`, `getRouteTitle`) e History API (`pushState`/`replaceState`/`popstate`), mai isolate in uno `useState` effimero.
   - La sicurezza account (`SecurityPanel.tsx`) risiede nella tab `IMPOSTAZIONI` (`/settings`) insieme a player, sorgenti/DOM, retention, diagnostica/manutenzione D1 (`AdminMaintenanceCard.tsx`) e switch tema (`ThemeToggle`).
   - Usare veri link `<a href>` dentro `<nav>` con `aria-current="page"` e `isPlainLeftClick` (es. tab principali in `App.tsx`, sub-tab in `LibraryView.tsx` e logo in `Navbar.tsx`) per preservare hover preview, apertura in nuova scheda (`Ctrl`/`Cmd`/tasto centrale), history avanti/indietro e accessibilità, mantenendo `textDecoration: 'none'` e il titolo pagina in CAPS LOCK (`getRouteTitle`).
   - Limitare la normalizzazione automatica del pathname (`replaceState` in `App.tsx`) a `route.kind === 'dashboard'` così i parametri query di `/pair?code=...` e `/mal-callback?...` non vengano alterati prima dell'elaborazione.
   - Non aggiungere route Worker lato server fuori da `/api/*` che possano intercettare i path SPA (`/library`, `/profiles`, `/devices`, `/mal`, `/backup`, `/pair`, `/mal-callback`) e mantenere `"not_found_handling": "single-page-application"` in `wrangler.jsonc`.

---

## 5. Test, Verifica & Rilascio

- La suite di test usa Vitest 4 + `@cloudflare/vitest-plugin` (`vitest.config.ts`) con progetti ordinati tramite `sequence.groupOrder` (`client-sdk`: `0`, `server`: `0`, `client-ui`: `0` con `jsdom` + `@testing-library/react`, `workers`: `1`, `maxWorkers: 2`, `testTimeout`/`hookTimeout: 30000`).
- Quando si wrappa `env.DB` (`D1Database`) in un `Proxy` nei test (es. `test/health.test.ts`), bindare sempre i metodi restituiti su `target` (`Reflect.get(target, prop, target)` + `.bind(target)`) per compatibilità con i campi privati di Miniflare/`workerd`.

Prima di qualsiasi commit, rilascio o deploy, eseguire e verificare senza errori:

```bash
npm run typecheck
npm run build
npm run build:docker
npm test
npx wrangler deploy --dry-run
```

Per creare un commit verificato e inviarlo su GitHub (`origin`):

```bash
./build-release.sh -m "feat: descrizione sintetica"
```

Flag supportati da `./build-release.sh`:
- `-m, --message "<msg>"`: messaggio di commit (se omesso viene richiesto interattivamente).
- `--skip-checks`: salta `typecheck`, `build`, `build:docker` e `test`.
- `--no-push`: esegue solo il commit locale senza `git push`.
- `--docker` / `--docker-tag <tag>`: compila anche l'immagine Docker locale durante i controlli.
- `-t, --tag <vX.Y.Z>`: crea un tag annotato e lo invia su `origin` attivando la release Docker su GitHub Actions (`.github/workflows/docker-release.yml`).
- `--deploy`: esegue `npm run deploy` dopo il push su GitHub.
- `--dry-run`: esegue le verifiche e mostra lo stato senza alterare git o effettuare push.
- `-y, --yes`: salta la conferma interattiva.
