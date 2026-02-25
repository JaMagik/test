
-- Single-row config table for deal wizard steps
CREATE TABLE public.deal_wizard_config (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.deal_wizard_config ENABLE ROW LEVEL SECURITY;

-- Everyone can read, only admins can update
CREATE POLICY "Authenticated users can view deal_wizard_config" ON public.deal_wizard_config FOR SELECT USING (true);
CREATE POLICY "Admins can manage deal_wizard_config" ON public.deal_wizard_config FOR ALL USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Insert default config
INSERT INTO public.deal_wizard_config (config) VALUES ('{
  "steps": {
    "client": {
      "enabled": true,
      "label": "Klient",
      "options": {
        "showNewClient": true,
        "showExisting": true
      },
      "fields": [
        {"key": "firstName", "label": "Imię", "visible": true, "required": true, "hint": ""},
        {"key": "lastName", "label": "Nazwisko", "visible": true, "required": false, "hint": ""},
        {"key": "address", "label": "Ulica / nr domu", "visible": true, "required": false, "hint": ""},
        {"key": "postalCode", "label": "Kod pocztowy", "visible": true, "required": false, "hint": ""},
        {"key": "city", "label": "Miasto", "visible": true, "required": false, "hint": ""},
        {"key": "phone", "label": "Telefon", "visible": true, "required": false, "hint": ""},
        {"key": "email", "label": "Email", "visible": true, "required": false, "hint": ""},
        {"key": "notes", "label": "Notatki", "visible": true, "required": false, "hint": ""}
      ]
    },
    "deal": {
      "enabled": true,
      "label": "Dane transakcji",
      "fields": [
        {"key": "dealTitle", "label": "Tytuł transakcji", "visible": true, "required": true, "hint": "Generowany automatycznie z nazwy klienta"},
        {"key": "scopeTypes", "label": "Typ zakresu", "visible": true, "required": true, "hint": "Wybierz co najmniej jeden"},
        {"key": "paymentType", "label": "Typ finansowania", "visible": true, "required": false, "hint": "Gotówka lub Dotacja"},
        {"key": "investmentType", "label": "Rodzaj inwestycji (Gotówka)", "visible": true, "required": false, "hint": "Nowy budynek / Modernizacja"},
        {"key": "source", "label": "Pozyskany z", "visible": true, "required": false, "hint": ""},
        {"key": "dealNotes", "label": "Notatki", "visible": true, "required": false, "hint": ""}
      ]
    },
    "technical": {
      "enabled": true,
      "label": "Audyt",
      "options": {
        "showStep": true,
        "condition": "dotacja",
        "auditRequired": true,
        "defaultTemplateIds": []
      },
      "fields": []
    },
    "task": {
      "enabled": true,
      "label": "Pierwsze działanie",
      "options": {
        "defaultActivityType": "call",
        "defaultGroupName": "Handlowcy",
        "defaultGroupId": null
      },
      "fields": [
        {"key": "activityType", "label": "Typ działania", "visible": true, "required": true, "hint": ""},
        {"key": "dueDate", "label": "Termin", "visible": true, "required": true, "hint": ""},
        {"key": "dueTime", "label": "Godzina", "visible": true, "required": false, "hint": ""},
        {"key": "priority", "label": "Priorytet", "visible": true, "required": false, "hint": ""},
        {"key": "assignees", "label": "Przypisanie", "visible": true, "required": false, "hint": ""},
        {"key": "ccUsers", "label": "Dodatkowe osoby (CC)", "visible": true, "required": false, "hint": "CC nie zmienia głównego wykonawcy"}
      ]
    }
  }
}'::jsonb);
