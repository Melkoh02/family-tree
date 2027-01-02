# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.10.1] - 2027-01-02

### Fixed

- The Games icon in the menu shows the word card on its forehead

## [0.10.0] - 2027-01-02

### Added

- A menu with all of Melkoh's apps: click the logo at the top left to open another one in a new tab

## [0.9.0] - 2026-12-31

### Added

- Install Kin on a phone or computer: it gets its own icon and opens full screen. Use “Install Kin” beside your trees where the browser offers it, or “Add to Home Screen” in Safari’s share menu on an iPhone. It still needs a connection

## [0.8.0] - 2026-12-31

### Added

- Compare trees: find out who is in both your tree and someone else’s, without either of you seeing the other’s. Kin says how sure it is and why, and each of you confirms or refuses whenever you like. Once you both confirm someone, you can share your tree, or only a part of it
- Choose what a viewer sees: all details or only names and relationships, or set dates, places, stories and living people one by one. You can also share only some people, such as everyone between two of them
- Say which person in a tree is you. The tree opens on you, and everyone shows how they are related to you. Only you see this

### Changed

- Viewers and editors no longer see who else a tree is shared with. Only its owner does

### Fixed

- The weekly backup works when it runs by itself

### Deployment

- Needs the database migrations `20270101000000_tree_selves.sql`, `20270101120000_share_limits.sql` and `20270102000000_comparisons.sql`, applied before the app is deployed

## [0.7.0] - 2026-12-31

### Added

- Fill in details or choose avatars for one person after another, from the list
- Invite people to a tree with a link, to view or to edit. A link works for 14 days and can be cancelled. New accounts still wait for approval before they see anything
- `yarn backup <folder>` saves every tree and the rest of the data to a folder on your computer

### Deployment

- Needs the database migration `20261231120000_invites.sql`, applied before the app is deployed

## [0.6.1] - 2026-12-31

### Fixed

- “Married”, “Separated” and the like stand between the two partners, instead of on the line down to their children
- Printing from a computer shows the whole tree again, instead of the phone view

## [0.6.0] - 2026-12-31

### Added

- Stories: moments and memories about one or more people, with a text, date and place if known. They show beside a person's details and in the timeline, and are part of downloaded trees
- On phones, the tree shows one person at a time with their closest family. “Whole tree” shows everyone

### Deployment

- Needs the database migration `20261231000000_stories.sql`, applied before the app is deployed

## [0.5.0] - 2026-12-31

### Added

- Tabs above the tree, with new ways to see the same family:
  - **List**: everyone by generation, family name or birthday month, with filters for living people and missing dates
  - **Dates**: birthdays, anniversaries and days of remembrance in the next year, and a file that adds them to a phone's or computer's calendar
  - **Timeline**: lives side by side, with a slider that shows everyone's age in any year. On phones, a list of events
  - **Fan**: three generations of someone's ancestors, with places to add missing parents. On phones, a list
  - **Web**: people joined by lines, which can be moved around
- “How are they related?” names and explains the relationship between any two people, and shows who is in between
- The tree can be printed on one page or saved as a PDF

### Changed

- Close family has its own line above the tree, where “Show everyone” is

## [0.4.0] - 2026-12-30

### Added

- The any-colour picker for avatars now also works for skin tone and hair colour

## [0.3.0] - 2026-12-30

### Added

- Sharing: owners let approved people view or edit a tree, change that later or stop sharing. People can leave a tree that was shared with them.
- An admin can set a new password for someone who forgot theirs, which also signs them out everywhere
- Everyone can change their own password while signed in
- Trees can be downloaded as a file, and brought back from one as a new tree
- Avatars have 32 hair styles, nine beard styles and ten more clothes colours, plus a picker for any other colour

### Changed

- The sample families use the new avatar styles

### Fixed

- An avatar option the app doesn't know no longer stops a tree from opening

### Upgrading

- Apply the migrations `20261230180000_tree_sharing.sql` and `20261230190000_set_password.sql` first

## [0.2.0] - 2026-12-30

### Added

- New accounts wait for an admin to approve them, and see nothing but the sample families until then
- An Accounts page where the admin approves, declines or blocks people

### Changed

- Signing up asks for a name, and no longer sends an email to confirm

### Upgrading

- Apply the migration `20261230120000_account_approval.sql` first. The oldest account becomes the admin.
- Then turn off "Confirm email" in Supabase

## [0.1.2] - 2026-12-30

### Added

- An icon for browser tabs and phone home screens

## [0.1.1] - 2026-12-30

### Changed

- The app is now called Kin, and lives at [kin.melkoh.dev](https://kin.melkoh.dev/)

## [0.1.0] - 2026-12-30

First release.

### Added

- Family trees that handle several marriages, adoption, fostering, step-parents and cousins who marry, with pan, zoom, search and a close family view
- Accounts: sign up with a confirmed email, sign in, and reset a forgotten password
- Creating, renaming and deleting trees
- Adding, editing, linking and removing people, with partial dates such as "about 1890", and bringing back removed people
- Customizable avatars that follow a person's age
- Sample families, open to everyone

### Known limits

- Trees can't be shared with other people yet
- Only members of the project's Supabase organization can confirm an account until an email service is set up

[0.10.1]: https://github.com/Melkoh02/kin/releases/tag/v0.10.1
[0.10.0]: https://github.com/Melkoh02/kin/releases/tag/v0.10.0
[0.9.0]: https://github.com/Melkoh02/kin/releases/tag/v0.9.0
[0.8.0]: https://github.com/Melkoh02/kin/releases/tag/v0.8.0
[0.7.0]: https://github.com/Melkoh02/kin/releases/tag/v0.7.0
[0.6.1]: https://github.com/Melkoh02/kin/releases/tag/v0.6.1
[0.6.0]: https://github.com/Melkoh02/kin/releases/tag/v0.6.0
[0.5.0]: https://github.com/Melkoh02/kin/releases/tag/v0.5.0
[0.4.0]: https://github.com/Melkoh02/kin/releases/tag/v0.4.0
[0.3.0]: https://github.com/Melkoh02/kin/releases/tag/v0.3.0
[0.2.0]: https://github.com/Melkoh02/kin/releases/tag/v0.2.0
[0.1.2]: https://github.com/Melkoh02/kin/releases/tag/v0.1.2
[0.1.1]: https://github.com/Melkoh02/kin/releases/tag/v0.1.1
[0.1.0]: https://github.com/Melkoh02/kin/releases/tag/v0.1.0
