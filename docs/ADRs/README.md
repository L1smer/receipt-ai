# Architecture Decision Records (ADR)

Each ADR records one architecture decision: the problem, the options we compared, what we chose and why.
Every ADR exists in two languages under the same number.

Każdy ADR opisuje jedną decyzję architektoniczną: problem, porównane opcje, wybór i uzasadnienie.
Każdy ADR ma dwie wersje językowe pod tym samym numerem.

| No. | English | Polski | Status |
| --- | --- | --- | --- |
| 001 | [React Native with Expo instead of Kotlin](en/ADR_001.md) | [React Native z Expo zamiast Kotlina](pl/ADR_001.md) | Proposed |
| 002 | [App architecture: layered React with screen hooks (MVVM equivalent)](en/ADR_002.md) | [Architektura aplikacji: warstwowy React z hookami ekranów (odpowiednik MVVM)](pl/ADR_002.md) | Proposed |
| 003 | [SQLite with expo-sqlite and the Drizzle ORM](en/ADR_003.md) | [SQLite z expo-sqlite i ORM-em Drizzle](pl/ADR_003.md) | Proposed |
| 004 | [On-device OCR engine](en/ADR_004.md) | [Silnik OCR na urządzeniu](pl/ADR_004.md) | Proposed |
| 005 | [Fine-tuned small model on the phone](en/ADR_005.md) | [Mały dotrenowany model na telefonie](pl/ADR_005.md) | Proposed |
| 006 | [On-device parsing with a cloud fallback](en/ADR_006.md) | [Analiza na telefonie z trybem awaryjnym w chmurze](pl/ADR_006.md) | Proposed |
| 007 | [Monorepo and tooling](en/ADR_007.md) | [Monorepo i narzędzia](pl/ADR_007.md) | Proposed |
| 008 | [Offline first, with sync to our backend](en/ADR_008.md) | [Najpierw offline, z synchronizacją z backendem](pl/ADR_008.md) | Proposed |
| 009 | [User accounts, although the course does not require them](en/ADR_009.md) | [Konta użytkowników, choć przedmiot ich nie wymaga](pl/ADR_009.md) | Proposed |

## Rules / Zasady

- Templates / Szablony: [English](../templates/en/ADR.md), [polski](../templates/pl/ADR.md).
- File name / Nazwa pliku: `ADR_NNN.md`, the same number in `en/` and `pl/`.
- Numbers are never reused. / Numery nie są używane ponownie.
- An accepted ADR is not rewritten. A changed decision gets a new ADR, and the old one is marked "Superseded by ADR-NNN".
  Zaakceptowanego ADR-a nie przepisujemy. Zmieniona decyzja dostaje nowy ADR, a stary otrzymuje status „Zastąpiona przez ADR-NNN”.
