# Family tree

A web app for building and sharing family trees. See [PLAN.md](PLAN.md) for scope, data model and build order.

## Run it

```
yarn install
yarn dev
```

It opens at http://localhost:5199. To sign in, copy `.env.example` to `.env.local` and fill it in. Without that, the app only shows the sample families.

Signed in or not, the app still shows the tree trial: sample families drawn from local data, with nothing saved.

| Command | What it does |
|---|---|
| `yarn lint` | Lint, with warnings treated as errors |
| `yarn test` | All tests, including the database ones |
| `yarn test:db` | Only the database tests |
| `yarn build` | Type check and production build |

## Database

The tables and access rules are SQL migrations in `supabase/migrations`, written for Supabase. The app uses Supabase for signing in, but does not save trees yet.

Their tests need no Docker or account: they run in PGlite, a Postgres that runs inside Node. CI runs them again on the real Supabase database, along with a test of signing up, signing in and resetting a password. To do that yourself, start one with the Supabase CLI and set `DATABASE_URL`.

When adding a table, turn on row level security, grant only what the app needs, and add the table to `supabase/tests/access.test.ts`, which fails until you do.

## How the tree is drawn

`src/tree/layout` turns a family into card positions and lines, in this order:

1. `unions.ts` groups parents and their shared children
2. `generations.ts` gives everyone a row
3. `blocks.ts` keeps partners side by side
4. `arrange.ts` orders each row to avoid crossing lines, then positions it
5. `route.ts` gives each family's lines their own lane

Sample families are in `src/family/samples`. To cover a new kind of family, add a sample: the layout tests run on all of them.
