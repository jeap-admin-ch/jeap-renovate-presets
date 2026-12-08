# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.12.1] - 2026-12-08

### Fixed

- Group dependencies without a `depType`, including Maven Wrapper, into the all-dependencies pull request. Remove the dependency-type matcher and the now-redundant Python-specific grouping rule so a separate wrapper PR no longer blocks grouped updates at `prConcurrentLimit: 1` (JEAP-8008).

## [0.12.0] - 2026-12-03

### Fixed

- `group-all-into-one-pr`, and therefore all four default presets, now groups Python dependencies into the all-dependencies pull request. `pip_requirements` (`requirements*.txt`), `pip_setup` (`setup.py`), and `pyenv` (`.python-version`) report dependencies without a dependency type, which the existing rule did not match, so each of these updates got its own pull request and, with `prConcurrentLimit: 1`, held back the grouped pull request. Python managers are now matched by category; grouping for other managers is unchanged. In the automerge variants, a grouped pull request containing a Python update remains manual.

## [0.11.0] - 2026-11-10

### Added

- `minimum-release-age` exempts internal reusable GitHub Actions workflows and actions from the cooldown. Like jEAP Maven dependencies, they are maintained in-house and adopted without delay. Third-party actions remain subject to the cooldown.

### Fixed

- Digest updates (`digest`, `pinDigest`), such as a GitHub Action pinned to a commit SHA, no longer hold the `renovate/stability-days` status pending indefinitely. They reach the branch without a release timestamp, which the default `timestamp-required` behaviour treated as never old enough. Contrary to the 0.10.0 entry, these update types were affected. Renovate still ages digest updates by the commit date of the tag they track before it creates or updates the branch, so the cooldown keeps applying.

## [0.10.1] - 2026-11-04

### Fixed

- `manual-angular-stack-major-updates` now also blocks major updates of NgRx (`@ngrx/**`). Each NgRx major version requires the matching Angular major version, so Renovate proposed NgRx majors that failed `npm install` against the Angular version the preset keeps.

## [0.10.0] - 2026-10-23

### Added

- Added `minimum-release-age`, which delays updates for upstream dependencies by 3 days to reduce exposure to supply chain attacks on newly published releases. jEAP Maven dependencies (`ch.admin.bit.jeap`) and vulnerability fixes are proposed without delay. npm keeps the equivalent cooldown from `config:best-practices`. Docker images from registries other than Docker Hub, and update types without release timestamps, are not delayed instead of staying pending indefinitely.

### Changed

- All four default presets now include `minimum-release-age`. Upstream updates appear 3 days after their release, and `osvVulnerabilityAlerts` is enabled, so Renovate also proposes fixes for vulnerabilities reported by osv.dev.
- The `compatibility-aware-kafka-message-deps*` presets clear the cooldown for message-type dependencies, whose compatible versions are determined by the Message Contract Service.

## [0.9.1] - 2026-10-20

### Fixed

- Run Spotless with the runner's `mvn` instead of `./mvnw`. The wrapper downloads its Maven distribution itself, which failed the post-upgrade task on runners without direct internet access.
- Download the post-upgrade script from the `main` branch. The `master` URL only worked through GitHub's redirect for the renamed default branch.

## [0.9.0] - 2026-10-15

### Fixed

- `ignore-npm` now disables npm dependency extraction instead of using an update-level package rule. This also excludes vulnerability-driven npm updates that previously bypassed the rule; consumers using this preset will no longer receive Renovate npm security updates.

### Changed

- Recommend `manual-angular-stack-major-updates` instead of `ignore-npm` in the default configuration examples and onboarding guidance, keeping normal npm maintenance enabled.
- Document the explicit npm opt-out, its effect on Renovate dependency reporting, and migration from existing onboarding configurations.

## [0.8.0] - 2026-10-14

### Added

- Apply Spotless automatically after Maven/Wrapper updates in reactor projects that configure the plugin, including inherited configuration. Preserve formatted Java files alongside version and changelog updates. The post-upgrade runner now requires Python 3 for effective-POM parsing.

## [0.7.0] - 2026-08-07

### Added

- Added `manual-angular-stack-major-updates` for repositories that perform coordinated Angular, Quadrel, ngx-translate, and TypeScript major migrations manually.

### Changed

- All four default presets now group updates from all managers, dependency types, and update types into one pull request.
- Automerge defaults merge the grouped pull request only when every included update is eligible for automerge.

## [0.6.0] - 2026-07-23

### Added

- Added recommended parameterized application-specific compatibility presets for production and DEV MCS.

### Changed

- Configured the compatibility-aware Kafka message dependency presets through runner-provided Message Contract Service URLs. The global preset remains an explicit fallback.

## [0.5.0] - 2026-07-23

### Changed

- Re-enabled platform-native automerge for routine Maven, Dockerfile, and Docker Compose updates.
- Documented platform-team onboarding, preset selection, configuration examples, and the possible multi-run behavior of Renovate-managed automerge.

## [0.4.0] - 2026-07-13

### Added

- New preset `ignore-kafka-message-deps`: excludes Kafka message-type dependencies from Renovate updates. Message-type dependencies represent interfaces that must be updated following the Expand-Migrate-Contract (EMC) compatibility approach, requiring coordinated updates across producer and consumer services. This preset prevents uncoordinated automatic updates.

### Changed

- `default-no-version-bump` now extends `ignore-kafka-message-deps`. This means all four main default presets (`default`, `default-automerge`, `default-no-version-bump`, `default-no-version-bump-automerge`) now exclude Kafka message-type dependencies with group IDs matching the pattern `*.messagetype.*`.

## [0.3.0] - 2026-06-25

### Added

- New preset `group-routine-maven-docker`: groups all routine updates (pin, pinDigest, digest, patch, minor) for `maven`, `dockerfile`, and `docker-compose` managers into a single PR to prevent PR starvation.
- New preset `group-major-maven-docker`: groups all major updates for `maven`, `dockerfile`, and `docker-compose` managers into a single PR.
- New canonical preset `post-upgrade`: runs Maven project version bump and conditional `CHANGELOG.md` updates in one branch-level `postUpgradeTasks` block. Version bump is skipped for projects without a `pom.xml`, and changelog update is skipped when no `CHANGELOG.md` exists.
- New script `post-upgrade.sh`: reads all Renovate upgrades from the generated JSON data file, bumps Maven project versions, updates existing changelogs, and stages the post-upgrade changes for Renovate.
- New preset `automerge`: enables automerge for routine Maven, Dockerfile, and Docker Compose updates.
- New default preset variants:
  - `default`: grouping, Maven project version bump, and conditional changelog update.
  - `default-automerge`: same as `default`, with automerge enabled.
  - `default-no-version-bump`: grouping only, without Maven project version bump or changelog update.
  - `default-no-version-bump-automerge`: same as `default-no-version-bump`, with automerge enabled.
- Automated smoke tests for `scripts/post-upgrade.sh` covering Maven, Docker digest, special-character dependency names, missing changelogs, and irrelevant upgrades.

### Changed

- `default-no-version-bump` extends the two new cross-manager presets (`group-routine-maven-docker`, `group-major-maven-docker`) after the existing fine-grained Maven groups. Because Renovate applies `packageRules` in order and later rules win for scalar fields like `groupName`, all Maven, Dockerfile, and Docker Compose updates are consolidated into at most two PRs (one routine, one major) per Renovate run.
- `default` now composes `default-no-version-bump` with `post-upgrade`.
- `default-automerge` now composes `default` with `automerge`.
- `automerge` uses a single explicit `matchManagers` and `matchUpdateTypes` selector instead of extending grouped presets. This keeps grouped Maven, Dockerfile, and Docker Compose PRs intact and enables automerge only for routine updates while leaving major updates manual.
- `default-no-version-bump` and `group-all-into-one-pr` set `prHourlyLimit: 1` in the presets so PR creation limits do not depend on the Renovate Bot runner configuration. `prConcurrentLimit: 1` remains in `group-all-into-one-pr`.
- `README.md` now documents the four default preset variants.
- `README.md` now documents Renovate `41.1.0` as the minimum version for the `post-upgrade` preset.
- `publiccode.yml` was updated to version `0.3.0`.
- The post-upgrade data template now uses Renovate JSON serialization for upgrade data, so dependency names with JSON-special characters do not break parsing.
- Docker digest changelog entries now use digest information when version fields are absent and skip entries that do not contain useful version or digest data.
- Missing root `CHANGELOG.md` handling is documented as intentional skip behavior; the script logs the skip and does not create a new changelog.
- Missing post-upgrade data files now log a warning and skip Maven version and changelog updates instead of failing the Renovate branch.
- `group-all-into-one-pr` now extends `config:recommended` and declares the Renovate schema like the other presets.

### Removed

- `presets/default-no-project-version-bump.json`: removed in favor of `default-no-version-bump`.
- `presets/post-upgrade-maven.json`: removed in favor of `post-upgrade`.
- `scripts/post-upgrade-maven.sh`: removed in favor of `scripts/post-upgrade.sh`.
- `scripts/update-changelog.sh`: removed in favor of `scripts/post-upgrade.sh`.
- `presets/bump-maven-project-version.json`: merged into `post-upgrade`.
- `presets/update-changelog-maven.json`: merged into `post-upgrade`.

## [0.2.0] - 2026-04-29

### Added

- Added preset to group all updates into one single PR

## [0.1.0] - 2026-04-14

### Added

- Added Maven changelog update script and preset

## [0.0.5] - 2026-04-10

### Added

- Added the group-github-actions preset

## [0.0.4] - 2026-04-09

### Changed

- Fixed automerge preset path for JEAP minor and patch updates

## [0.0.3] - 2026-04-08

### Added

- Added the ignore-docker-compose preset

## [0.0.2] - 2025-12-09

### Changed

- Added the bump-maven-project-version preset to the default preset

## [0.0.1] - 2025-11-25

### Changed

- Initial version.
