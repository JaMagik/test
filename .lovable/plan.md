
## Plan: Modal szczegolów i akcji dla wydarzen w Kalendarzu

### Zakres zmian

Plik: `src/pages/Calendar.tsx` -- jedyny plik do modyfikacji.

### Co zostanie zrobione

**1. Nowy komponent `ActivityDetailDialog`** wewnatrz Calendar.tsx:
- Otwierany po kliknieciu na wydarzenie typu Activity (isActivity=true)
- Wyswietla: typ dzialania (ikona + label), klient, transakcja, owner (pobierany z profiles), priorytet, termin (data+godzina), notatka (description)
- Dla wydarzen nie-Activity (deal milestones, tasks, tickets) -- klikniecie dziala jak dotychczas (otwiera DayDetailDialog)

**2. Cztery sekcje akcji w modalu:**

A) **"Oznacz jako wykonane"** -- przycisk z potwierdzeniem (window.confirm lub inline confirm)
   - `UPDATE activities SET status='done', is_done=true WHERE id=...`
   - `logTimelineEvent({ eventType: "activity_completed", ... })`
   - Zamkniecie modalu + refresh + toast

B) **"Anuluj"** -- przycisk z potwierdzeniem
   - `UPDATE activities SET status='canceled' WHERE id=...`
   - `logTimelineEvent({ eventType: "activity_canceled", ... })`
   - Zamkniecie modalu + refresh + toast

C) **"Przeloz"** -- inline date picker + time input
   - Po zapisie: `UPDATE activities SET due_date=..., due_time=... WHERE id=...`
   - `logTimelineEvent({ eventType: "activity_updated", description: "stary -> nowy", metadata: {...} })`
   - Zamkniecie modalu + refresh + toast

D) **"Edytuj"** -- inline edycja: owner (select z profiles), priorytet (low/medium/high), notatka (textarea)
   - Po zapisie: `UPDATE activities SET assigned_to=..., priority=..., description=... WHERE id=...`
   - `logTimelineEvent({ eventType: "activity_updated", metadata: { changed_fields: [...] } })`

**3. Integracja z istniejacymi widokami:**
- Klikniecie na DraggableEventChip / DraggableEventRow / EventRow otwiera nowy modal jesli `evt.isActivity`
- Stan: `activityModalEvent: CalendarEvent | null` w CalendarPage
- Callback `onEventClick` przekazywany do MonthView, WeekView, DayView, DayDetailDialog
- Po zamknieciu modalu z akcja -- `loadEvents()` odswiezy kalendarz

**4. Potwierdzenie dla akcji destrukcyjnych:**
- "Oznacz jako wykonane" i "Anuluj" beda mialy dwuetapowe potwierdzenie (inline -- klikasz raz pojawia sie "Czy na pewno?", klikasz drugi raz wykonuje akcje)

### Szczegoly techniczne

- `CalendarEvent` juz zawiera: `activityId`, `clientId`, `dealId`, `status`, `description`, `activityType`, `clientName`
- Brakuje: `assigned_to`, `priority` -- te dane beda pobierane osobnym zapytaniem przy otwarciu modalu (lekki fetch po activity ID)
- Profiles do wyboru ownera: fetch z `profiles` tabeli
- Priorytet: select z opcjami low/medium/high
- Date picker: Popover + Calendar component (shadcn) z `pointer-events-auto`
- Time input: prosty input type="time"
- Akcje "Wykonane"/"Anuluj" widoczne tylko gdy `status === "open"`
- Akcja "Przywroc" (RotateCcw) widoczna gdy `status !== "open"` -- ustawia z powrotem na `open`
