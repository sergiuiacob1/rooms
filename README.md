# Rooms

Web app for allocating people to rooms. React + Vite on GitHub Pages, data in Supabase. The interface is in Romanian.

- `npm run dev` starts it locally and needs `.env` (see `.env.example`).
- Pushing to `main` deploys. The build reads its values from GitHub Actions secrets.
- Database schema: `supabase/migrations`. Only users listed in `private.members` can access data.
