# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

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

[0.2.0]: https://github.com/Melkoh02/kin/releases/tag/v0.2.0
[0.1.2]: https://github.com/Melkoh02/kin/releases/tag/v0.1.2
[0.1.1]: https://github.com/Melkoh02/kin/releases/tag/v0.1.1
[0.1.0]: https://github.com/Melkoh02/kin/releases/tag/v0.1.0
