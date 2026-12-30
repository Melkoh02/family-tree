# Family tree

A web app for building and sharing family trees. See [PLAN.md](PLAN.md) for scope, data model and build order.

## Run it

```
yarn install
yarn dev
```

The app currently shows the tree trial: sample families drawn from local data, with nothing saved.

| Command | What it does |
|---|---|
| `yarn lint` | Lint, with warnings treated as errors |
| `yarn test` | Unit tests |
| `yarn build` | Type check and production build |

## How the tree is drawn

`src/tree/layout` turns a family into card positions and lines, in this order:

1. `unions.ts` groups parents and their shared children
2. `generations.ts` gives everyone a row
3. `blocks.ts` keeps partners side by side
4. `arrange.ts` orders each row to avoid crossing lines, then positions it
5. `route.ts` gives each family's lines their own lane

Sample families are in `src/family/samples`. To cover a new kind of family, add a sample: the layout tests run on all of them.
