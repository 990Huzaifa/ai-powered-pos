# AI Powered POS

Tenant POS dashboard. Vite + React 18 + TypeScript + Tailwind v4.

## Run

```bash
npm install
cp .env.example .env
npm run dev      # http://localhost:5174
npm run build
npm run preview
```

Requires the Nest API at `VITE_API_BASE_URL` (default `http://localhost:3000`).

## Env

| Var | Default |
| --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:3000` |
| `VITE_APP_NAME` | `AI Powered POS` |
| `VITE_APP_URL` | `http://localhost:5174` |
| `VITE_PLATFORM_DOMAIN` | `pos.com` |

## User manual

Staff guide, in parts: [docs/user-manual](docs/user-manual/README.md).

## Notes

- Session is stored in `localStorage` as `pos_tenant_auth`; selected restaurant as `pos_selected_restaurant`.
- A 401 response clears the session and redirects to `/login`.
- Amounts are minor units (paisa) and shown as PKR.
