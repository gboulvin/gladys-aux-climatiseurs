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

## [1.1.0] - 2026-12-03

### Added

- First version of the AUX (climatiseurs) integration, created from the Gladys JavaScript template: login to the AUX cloud (AC Freedom account, four server regions), discovery of the air conditioners and their features (power, mode, target and room temperature, fan speed, swing), commands and periodic refresh.
- Scene triggers: air conditioner error, air conditioner connection changed.
- Scene actions: set an air conditioner (power, mode, temperature), refresh the air conditioners.
- Dashboard widget listing the air conditioners with a refresh button.
- "Test the connection" button in the configuration.
- Descriptions and texts in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version (0.16.1, unchanged).

### Removed

- The demo devices, the Open-Meteo example and the demo scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-aux-climatiseurs/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-aux-climatiseurs/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-aux-climatiseurs/releases/tag/v1.1.0
