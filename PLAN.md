# Kin: plan

Status: tree trial built (milestone 1). Database, access rules, sign-up and sign-in built (milestone 2). Creating trees and adding, editing, linking and removing people built (milestone 3), 30 December 2026. The phone tree, list, timeline, fan and web views, a relationship finder and the dates page built, 31 December 2026. Named Kin, and will live at `kin.melkoh.dev`.

Designs of the views: https://claude.ai/artifact/3WkuEWENsUCityykRE28d5

Designs: https://claude.ai/artifact/6HFCV12byPTtYWUYDTB1fw (row A, warm heirloom, is the chosen look)

## What we are building

A web app where anyone can sign up, build a family tree and invite relatives. It works on phones and large screens. It stands out in two ways:

1. **Real families fit.** Remarriage, half-siblings, adoption, step and foster parents, and unknown parents are normal cases, and the tree shows them clearly.
2. **Dates people come back for.** Birthdays, anniversaries and days of remembrance, with email reminders.

### In version 1

- Sign up, sign in, delete account
- Create a tree; add, edit and remove people, partnerships and parents
- Tree view: pan, zoom, search, and centring on any person
- A customizable avatar for each person
- Person profile with family grouped by partnership, and stories
- Filling in dates and choosing avatars for one person after another, from the list
- Dates page. Dates can be saved to a phone's or computer's own calendar, which can remind people without any emails from Kin. Email reminders need an email service and wait until there is one.
- Invites with three roles: owner, can edit, can view
- Optional public link that hides living people
- Export of all tree data as JSON

### Later

- Photos of people and photo albums
- GEDCOM import and export. The data model below is shaped so this fits.
- Merging trees, matching with other users' trees, DNA, native apps

## Decisions

| Topic | Choice | Reason |
|---|---|---|
| Look | A, warm heirloom: album pages, framed portraits, Newsreader type, oxblood accent | Chosen 29 December 2026 |
| Portraits | Drawn avatars, no photos in the first versions | Chosen 29 December 2026. Nothing to upload, store or moderate |
| Frontend | React, TypeScript, Vite | Same as your recent web projects |
| Backend | Supabase (Postgres, auth, functions) | Family links are relational, and access rules can be enforced in the database |
| Tree drawing | HTML cards, SVG lines, `d3-zoom` for pan and zoom | Cards stay accessible and easy to style |
| Tree layout | Our own layout code | Beat `elkjs` in the trial, see below |
| Tests | Vitest, plus database access-rule tests | Relationship logic and privacy are where bugs hurt most |

## Data model

| Table | Holds |
|---|---|
| `accounts` | Name, email, whether an admin approved it, who is an admin |
| `trees` | Name, owner; later the public link and its token |
| `tree_members` | User, tree, role (editor or viewer) |
| `tree_selves` | Which person in a tree each account is. Only they see it |
| `invites` | Tree, role, expiry. The id is the secret part of the link |
| `comparisons` | Two trees being compared. Until someone accepts, the id is the secret part of the link |
| `matches` | Two people who may be the same, how sure Kin is, why, and what each owner answered |
| `people` | Names, birth and death dates and places, living status, avatar |
| `partnerships` | Two people, type (married, partners), start, end, how it ended |
| `parent_links` | Child, parent, kind (birth, adoptive, step, foster), start date |
| `life_events` | Person, date, title, note |
| `reminder_settings` | User, tree, which dates, how far ahead, time zone |

An avatar is a handful of choices, not an image: male or female, age, skin tone, hair, hair colour, clothes, glasses and beard style. Every colour is a ready one or any other. Unless an age is picked, it follows the person's dates (child under 13, teen under 18, old from 65), so avatars grow up by themselves. Someone without an avatar shows their initials.

Owners share a tree with approved accounts by email address, to view or to edit. For a viewer they can leave out people, dates, places, stories or who living people are. Access rules can only hide whole rows, so someone with limits cannot read the tables at all: `open_limited_tree` gives them what is left. The people to share are a fixed list, so nobody added later is shared by accident. Or they send a link, which anyone who has it can use for 14 days to join the tree. Someone new signs up from the link and joins, but still waits for an admin before seeing anything. The owner can cancel a link; people who already joined stay until they are removed.

Two owners can compare trees without seeing each other's. One sends a link that works once, the other picks a tree, and the database looks for people who are in both. It scores names (spelled in different ways), dates, places and relatives, and turns that into a percentage. A name alone never gets past 70%. Each owner then says whether it's the same person, whenever they like. Once both confirmed someone, either can share all of their tree or a part, such as everyone from the shared relative down to themselves.

New accounts wait until an admin approves them, and see nothing before that. Email addresses are not checked, so the admin has to know who is asking. Reset emails only reach the project's own team, so an admin sets a new password for anyone else who forgot theirs.

`accounts` and the six tables that hold a tree exist: `trees`, `tree_members`, `people`, `partnerships`, `parent_links` and `stories`. The rest come with the milestone that needs them.

A story has a title and is about one or more people. Its text, date and place are optional. Viewers do not see stories that are only about removed people. When people are cleared out for good after 30 days, that job also has to take them out of stories.

Rules that keep this sound:

- **Parents are linked one by one, not as a couple.** A child can have two birth parents and two adoptive parents, or just one known parent.
- **Siblings, half-siblings, grandparents and cousins are calculated, never stored.** Half-siblings share exactly one birth parent.
- **An unknown parent is a missing link.** If two siblings share an unknown parent, a placeholder person holds that fact.
- **Dates can be partial.** Year, month and day are separate, with a marker for exact, about, before or after. Reminders need a day and month.
- **Every row belongs to one tree.** Links can only join people in the same tree.
- **Nobody can be their own ancestor.** The database rejects it.
- **Removing a person is reversible for 30 days.** Viewers stop seeing them at once. Clearing them out after 30 days still needs a scheduled job.
- **An account that owns a tree cannot be deleted.** Account deletion must first delete the tree or hand it over, so relatives never lose a shared tree by surprise.

## Privacy

Users enter details about relatives who never signed up, including children. This is the biggest product risk.

- Trees are private by default.
- People count as living unless they have a death date, are marked as deceased, or were born over 110 years ago.
- The public link is served by a function that removes living people's names, avatars and dates before sending anything. Hiding them in the page is not enough.
- Public pages ask search engines not to index them.
- Nobody can read comparisons or matches directly. Functions give each owner only their own person, the percentage, and which facts agree or differ, never the other's values. The other's answer shows after answering, so nobody just agrees.
- A comparison still says something: a match on a birthday tells you the other tree has that birthday. So it takes both owners, each person has at most one match, trees can be compared ten times a day, and either owner can end it.
- Anyone can request removal of their own details, even without an account.
- Export and full deletion are in version 1.
- Before public launch, get the privacy policy and terms checked for the countries you launch in.

## Screens

| Screen | Desktop | Phone |
|---|---|---|
| Tree | Whole tree of framed portraits; choosing someone opens their page | One person at a time, with parents above and children below |
| Profile | Family by partnership, beside life events | Stacked |
| Add relative | Form with a live preview of the new link | Full-screen form |
| Dates | List of the next year by month, file for the calendar | List |
| List, timeline, fan, web | Tabs above the tree | The timeline is a list of events and the fan a list of ancestors |
| Sharing | Members, invites, public link preview | Stacked |

The person's page became a panel beside the tree, or below it on a phone. Phones show one person at a time with their closest family, and the whole tree when asked for it.

## Build order

Each milestone ends with something you can use and check.

1. **Tree trial.** Draw hard sample families from local data: three marriages, adoption with known birth parents, cousins who marry, 500 people. Done when lines are readable and panning is smooth. This comes first because it is the riskiest part.
2. **Foundation.** Repo with `main` and `develop`, CI, database, access rules with tests, sign-up and sign-in.
3. **Build a tree.** Add, edit and remove people and links; tree, search and profile on phone and desktop.
4. **Dates.** Dates page, reminder settings, daily email job. Covers 29 February, time zones and people who have died.
5. **Sharing and privacy.** Invites, roles, public link, export, deletion, removal requests.
6. **Launch readiness.** First-use flow, abuse limits, accessibility pass, backups with a tested restore, legal pages.

## What the tree trial showed

Both layouts drew the same sample families. For 500 people:

| | Our layout | `elkjs` |
|---|---|---|
| Couples standing side by side | 152 of 152 | 99 of 152 |
| Places where lines of different families cross | 70 | 629 |
| Time to lay out | about 0.1 s | about 2 s |

- **Hard families work.** Three marriages, two sets of parents, cousins who marry and marriages a generation apart all draw without shared lines or lines over cards. Tests check this on every sample and on generated families.
- **Panning and zooming stay smooth** with 500 people: about 12 ms a frame on the development machine. Not yet measured on a real phone.
- **A whole tree of 500 is not readable.** It is about 30,000 px wide and fits the screen only at 5% zoom. Large trees should open on one person's close family (15 people for a typical person), with the whole tree as an option. Close family includes all descendants, so an early ancestor can still bring in hundreds.
- **Zoomed out, cards show less but larger**: first names only, then avatars only.

## Before inviting anyone

- Set the project's site address to the real one, and its shortest password to 8 characters.
- Replace the database password.

## Main risks

| Risk | Response |
|---|---|
| Tangled trees are unreadable | Open large trees on one person's close family |
| Portrait cards are tall, so fewer people fit on screen | Cards show only a name or avatar when zoomed out |
| Avatars cannot match everyone | Add hair styles and other options as people ask; initials always work |
| Private details leak | Rules in the database, tests for every role, server-side removal |
| Two relatives edit the same person | Detect the conflict and show both versions, never silently overwrite |
| Reminder emails land in spam | Verified sending domain, unsubscribe link, one digest rather than many emails |

## Still open

- Free, paid or both; this sets limits on people and emails
- Launch countries and languages; name order and date formats depend on it
