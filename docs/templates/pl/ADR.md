# ADR-NNN: {Krótki tytuł, który nazywa problem i wybrane rozwiązanie}

<!--
JAK KORZYSTAĆ Z SZABLONU

1. Skopiuj ten plik do docs/ADRs/pl/ADR_NNN.md. NNN to kolejny wolny numer.
   Numery rosną o jeden i nigdy nie są używane ponownie.
2. Zastąp każde {pole do uzupełnienia} i usuń wszystkie komentarze takie jak ten.
3. Jeden ADR opisuje jedną decyzję. Zmieść się na jednej lub dwóch stronach.
4. Sekcje oznaczone jako „opcjonalne” można usunąć, jeśli nic nie wnoszą.
5. Wersję angielską zapisz w docs/ADRs/en/ADR_NNN.md pod tym samym numerem.
6. Gdy status to „Zaakceptowana”, nie przepisuj decyzji. Jeśli decyzja się
   zmieni, napisz nowy ADR, a w tym ustaw status „Zastąpiona przez ADR-NNN”.

ADR (Architecture Decision Record) to rekord decyzji architektonicznej.
Szablon oparty na MADR 4.0.0 (https://adr.github.io/madr/) oraz na artykule
Michaela Nygarda „Documenting Architecture Decisions” (2011).
-->

| Pole | Wartość |
| --- | --- |
| **Status** | {Proponowana / Zaakceptowana / Odrzucona / Wycofana / Zastąpiona przez ADR-NNN} |
| **Data** | {RRRR-MM-DD, dzień ostatniej zmiany decyzji} |
| **Osoby decydujące** | {wszyscy, którzy brali udział w decyzji} |
| **Konsultowano** | {opcjonalnie: osoby pytane o opinię, na przykład prowadzący} |
| **Powiązane** | {opcjonalnie: wymaganie, kamień milowy, issue na GitHubie lub inne ADR-y} |

## Kontekst i opis problemu

<!--
Od dwóch do pięciu zdań. Opisz sytuację i to, co na nią wpływa: ograniczenia
techniczne, wymagania przedmiotu, umiejętności zespołu, czas. Zakończ pytaniem,
na które odpowiada ten ADR. Pisz neutralnie: same fakty, jeszcze bez rozwiązania.
-->

{Opisz sytuację i problem. Na jakie pytanie musimy odpowiedzieć?}

## Czynniki decyzyjne

<!-- Opcjonalne. Kryteria, według których oceniamy opcje, od najważniejszego. -->

- {Czynnik 1, na przykład wymaganie przedmiotu}
- {Czynnik 2, na przykład potrzebna cecha, taka jak działanie offline}
- {Czynnik 3, na przykład ograniczenie, takie jak doświadczenie zespołu}

## Rozważane opcje

<!-- Co najmniej dwie realne opcje, opisane na tym samym poziomie szczegółowości. Wybraną podaj jako pierwszą. -->

1. {Opcja 1}
2. {Opcja 2}
3. {Opcja 3}

## Podjęta decyzja

<!-- Pełne zdania w stronie czynnej: „Używamy…”, „Będziemy…”. Powiąż uzasadnienie z czynnikami decyzyjnymi. -->

Wybrana opcja: **{Opcja 1}**, ponieważ {główny powód, powiązany z czynnikami decyzyjnymi}.

Będziemy {co zespół robi w wyniku tej decyzji}.

### Konsekwencje

<!-- Co się zmienia po tej decyzji. Wypisz wszystkie konsekwencje, nie tylko pozytywne. -->

- Pozytywna: {konsekwencja}
- Pozytywna: {konsekwencja}
- Negatywna: {konsekwencja oraz to, jak ją ograniczamy}

### Weryfikacja

<!--
Opcjonalne. Jak sprawdzimy, że decyzja została wdrożona i że działa:
spike, test, zasada w code review, pomiar.
-->

{Jak potwierdzimy tę decyzję.}

## Zalety i wady opcji

<!-- Opcjonalne. Użyj tej sekcji, gdy porównanie nie mieści się w sekcjach powyżej. -->

### {Opcja 1}

{Jedno zdanie opisu opcji albo link do szczegółów.}

- Zaleta: {argument}
- Neutralne: {argument}
- Wada: {argument}

### {Opcja 2}

{Jedno zdanie opisu opcji albo link do szczegółów.}

- Zaleta: {argument}
- Wada: {argument}

### {Opcja 3}

{Jedno zdanie opisu opcji albo link do szczegółów.}

- Zaleta: {argument}
- Wada: {argument}

## Dodatkowe informacje

<!--
Opcjonalne. Dowody i linki: dokumentacja, benchmarki, wyniki spike’a,
powiązane ADR-y. Napisz też, kiedy warto wrócić do tej decyzji.
-->

- {Link lub notatka}
- Wróć do tej decyzji, gdy {warunek}.
