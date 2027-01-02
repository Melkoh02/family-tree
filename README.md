# Kin

A web app for building and sharing family trees. See [PLAN.md](PLAN.md) for scope, data model and build order.

## Run it

```
yarn install
yarn dev
```

It opens at http://localhost:5199. To sign in, copy `.env.example` to `.env.local` and fill it in. Without that, the app only shows the sample families.

Signed in, you can create trees and add, edit, link and remove people. The sample families are open to everyone.

| Command | What it does |
|---|---|
| `yarn lint` | Lint, with warnings treated as errors |
| `yarn test` | All tests, including the database ones |
| `yarn test:db` | Only the database tests |
| `yarn build` | Type check and production build |

## Database

The tables and access rules are SQL migrations in `supabase/migrations`, written for Supabase. The app reads and saves trees through `src/trees/store.ts`.

Their tests need no Docker or account: they run in PGlite, a Postgres that runs inside Node. CI runs them again on the real Supabase database, along with tests of the app's own loading and saving, and of signing up, signing in and resetting a password. To do that yourself, start one with the Supabase CLI and set `DATABASE_URL`.

New accounts open nothing until an admin approves them on the Accounts page. There is no way to become an admin in the app. In a new database, sign up and then run this as the database owner:

```sql
update public.accounts set status = 'approved', is_admin = true where email = 'you@example.com';
```

When adding a table, turn on row level security, add the "Only approved accounts" policy, grant only what the app needs, and add the table to `supabase/tests/access.test.ts`, which fails until you do.

A downloaded tree is a JSON file, written and checked by `src/trees/treeFile.ts`. When people, links or stories get a new field, add it there too, or it is lost from downloads.

## Backups

Supabase's free plan has no backups. `yarn backup <folder>` saves everything in the linked project to a new folder inside the one you name, without changing anything. It needs the Supabase CLI to be signed in and linked (`npx supabase login`, `npx supabase link`), and Node 24.

Each tree becomes a file that anyone can bring back on the "Your trees" page. `everything.json` has all rows as they are in the database, with removed people, accounts and who trees are shared with, but no passwords and no invite links. Backups hold private family data, so keep them out of this repository. The script refuses a folder inside it.

## Ways to see a family

`src/views` holds the phone tree (`NearView.tsx`), list, timeline, fan and web. What they show is worked out in `src/family`, without any drawing: `groups.ts`, `history.ts`, `ancestors.ts`, `relationship.ts`, `upcoming.ts` and `ages.ts`. Only `webLayout.ts` decides on places, with `d3-force`. `TreeWorkspace.tsx` switches between the views and keeps the chosen person open beside each of them.

`src/app-menu` is the menu with all the apps, behind the logo. It is a copy: the original is in [melkoh.dev](https://github.com/Melkoh02/melkoh.dev/tree/master/app-menu).

`src/tree/PrintedTree.tsx` puts the whole tree on one landscape page for printing or saving as a PDF.

## Deploying

Pushing to `main` checks, builds and deploys the app to GitHub Pages. The two settings from `.env.example` have to exist as repository variables. Migrations are applied separately: `npx supabase@3.8.0 db push --remote`.

## How the tree is drawn

`src/tree/layout` turns a family into card positions and lines, in this order:

1. `unions.ts` groups parents and their shared children
2. `generations.ts` gives everyone a row
3. `blocks.ts` keeps partners side by side
4. `arrange.ts` orders each row to avoid crossing lines, then positions it
5. `route.ts` gives each family's lines their own lane

Sample families are in `src/family/samples`. To cover a new kind of family, add a sample: the layout tests run on all of them.
