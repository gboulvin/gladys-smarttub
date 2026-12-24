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

## [1.1.0] - 2026-12-10

### Added

- First version of the SmartTub integration, created from the Gladys JavaScript template.
- SmartTub cloud client: sign-in with the account email and password, spas discovery, automatic re-login.
- One device per spa: water and ambient temperature, adjustable target temperature, heater, filtration and online indicators, jets/blower/circulation pumps, light zones (on/off and brightness).
- Scene triggers `spa_error`, `spa_offline` and `spa_back_online`; scene actions `set_temperature`, `set_heat_mode` and `refresh_spa`; dashboard widget `spa_status`; a "Test the connection" button.
- Manifest texts and user documentation in English, French, German and Spanish; a SmartTub cover image.

### Changed

- The SDK `@gladysassistant/integration-sdk` is on its latest version (0.16.1).

### Removed

- The demo devices, the Open-Meteo weather example and the template demo scene entries.

[Unreleased]: https://github.com/gboulvin/gladys-smarttub/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-smarttub/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-smarttub/releases/tag/v1.1.0
