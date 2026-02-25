import {
  Phone, Users, Mail, CheckSquare, Clock, StickyNote, MapPin,
  Ruler, FileText, RefreshCw, FileSignature, Receipt, UtensilsCrossed,
  ClipboardCheck,
  type LucideIcon,
} from "lucide-react";

export interface ActivityTypeCfg {
  icon: LucideIcon;
  color: string;
  label: string;
}

export const ACTIVITY_TYPE_MAP: Record<string, ActivityTypeCfg> = {
  call:                  { icon: Phone,           color: "text-green-600",   label: "Telefon"              },
  meeting:               { icon: Users,           color: "text-blue-600",    label: "Spotkanie"            },
  email:                 { icon: Mail,            color: "text-orange-500",  label: "E-mail"               },
  task:                  { icon: CheckSquare,     color: "text-purple-600",  label: "Zadanie"              },
  note:                  { icon: StickyNote,      color: "text-gray-500",    label: "Notatka"              },
  visit:                 { icon: MapPin,          color: "text-cyan-600",    label: "Wizyta"               },
  measurement:           { icon: Ruler,           color: "text-teal-600",    label: "Pomiar"               },
  offer_preparation:     { icon: FileText,        color: "text-indigo-600",  label: "Przygot. oferty"      },
  follow_up:             { icon: RefreshCw,       color: "text-amber-600",   label: "Follow-up"            },
  contract_preparation:  { icon: FileSignature,   color: "text-violet-600",  label: "Przygot. umowy"       },
  invoice_issue:         { icon: Receipt,         color: "text-rose-600",    label: "Faktura"              },
  deadline:              { icon: Clock,           color: "text-red-600",     label: "Termin"               },
  lunch:                 { icon: UtensilsCrossed, color: "text-yellow-600",  label: "Obiad"                },
  checklist_task:        { icon: ClipboardCheck,  color: "text-emerald-600", label: "Checklista"           },
  status_change:         { icon: RefreshCw,       color: "text-muted-foreground", label: "Zmiana statusu"  },
  file_upload:           { icon: FileText,        color: "text-muted-foreground", label: "Plik"            },
  system:                { icon: Clock,           color: "text-muted-foreground", label: "System"          },
};

export const DEFAULT_ACTIVITY_CFG: ActivityTypeCfg = {
  icon: CheckSquare,
  color: "text-muted-foreground",
  label: "Działanie",
};

export function getActivityCfg(type: string): ActivityTypeCfg {
  return ACTIVITY_TYPE_MAP[type] ?? DEFAULT_ACTIVITY_CFG;
}

/** 4 main quick-action types used in buttons and forms */
export const QUICK_ACTIVITY_TYPES = ["call", "meeting", "email", "task"] as const;
export type QuickActivityType = typeof QUICK_ACTIVITY_TYPES[number];
