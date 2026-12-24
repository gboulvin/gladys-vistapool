# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- An error of Gladys right after the connection (restart, too many requests) no longer stops the integration.

## [1.1.0] - 2026-12-10

### Added

- Vistapool cloud integration: one device per pool (water temperature, pH, ORP, filtration, relays 1-4, electrolysis boost), polled at a configurable interval, switches controlled through the cloud.
- Scene trigger `ph_out_of_range`, scene actions `set_filtration` and `refresh_pool`, dashboard widget `pool_status`.
- Documentation in English, French, German and Spanish, and a cover image.

### Changed

- Checked the SDK: `@gladysassistant/integration-sdk` 0.16.1 is already the latest version.

### Removed

- The template's demo devices, weather driver, scene trigger, action and widget.

[Unreleased]: https://github.com/gboulvin/gladys-vistapool/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-vistapool/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-vistapool/releases/tag/v1.1.0
