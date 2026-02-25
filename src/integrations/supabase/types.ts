export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          activity_type: Database["public"]["Enums"]["activity_type"]
          assigned_to: string | null
          assignee_group_id: string | null
          assignee_type: string
          assignee_user_id: string | null
          canceled_by: string | null
          canceled_note: string | null
          canceled_reason: string | null
          claimed_at: string | null
          claimed_by_user_id: string | null
          client_id: string | null
          completed_at: string | null
          contact_id: string | null
          created_at: string
          created_by: string | null
          deal_id: string | null
          description: string | null
          due_date: string | null
          due_time: string | null
          end_time: string | null
          goal_id: string | null
          id: string
          is_done: boolean | null
          metadata: Json | null
          outcome: string | null
          outcome_note: string | null
          priority: string | null
          project_id: string | null
          reschedule_note: string | null
          reschedule_reason: string | null
          scope: string
          status: string
          ticket_id: string | null
          title: string
        }
        Insert: {
          activity_type?: Database["public"]["Enums"]["activity_type"]
          assigned_to?: string | null
          assignee_group_id?: string | null
          assignee_type?: string
          assignee_user_id?: string | null
          canceled_by?: string | null
          canceled_note?: string | null
          canceled_reason?: string | null
          claimed_at?: string | null
          claimed_by_user_id?: string | null
          client_id?: string | null
          completed_at?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          description?: string | null
          due_date?: string | null
          due_time?: string | null
          end_time?: string | null
          goal_id?: string | null
          id?: string
          is_done?: boolean | null
          metadata?: Json | null
          outcome?: string | null
          outcome_note?: string | null
          priority?: string | null
          project_id?: string | null
          reschedule_note?: string | null
          reschedule_reason?: string | null
          scope?: string
          status?: string
          ticket_id?: string | null
          title: string
        }
        Update: {
          activity_type?: Database["public"]["Enums"]["activity_type"]
          assigned_to?: string | null
          assignee_group_id?: string | null
          assignee_type?: string
          assignee_user_id?: string | null
          canceled_by?: string | null
          canceled_note?: string | null
          canceled_reason?: string | null
          claimed_at?: string | null
          claimed_by_user_id?: string | null
          client_id?: string | null
          completed_at?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          description?: string | null
          due_date?: string | null
          due_time?: string | null
          end_time?: string | null
          goal_id?: string | null
          id?: string
          is_done?: boolean | null
          metadata?: Json | null
          outcome?: string | null
          outcome_note?: string | null
          priority?: string | null
          project_id?: string | null
          reschedule_note?: string | null
          reschedule_reason?: string | null
          scope?: string
          status?: string
          ticket_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_assignee_group_id_fkey"
            columns: ["assignee_group_id"]
            isOneToOne: false
            referencedRelation: "user_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "activity_goal_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "service_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_cancel_reason_definitions: {
        Row: {
          activity_type: string
          created_at: string
          id: string
          is_active: boolean | null
          label: string
          sort_order: number | null
        }
        Insert: {
          activity_type: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          label: string
          sort_order?: number | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          label?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      activity_goal_definitions: {
        Row: {
          activity_types: string[]
          created_at: string
          id: string
          is_active: boolean
          label: string
          sort_order: number
        }
        Insert: {
          activity_types?: string[]
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          sort_order?: number
        }
        Update: {
          activity_types?: string[]
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      activity_outcome_definitions: {
        Row: {
          activity_type: string
          created_at: string
          id: string
          is_active: boolean | null
          label: string
          needs_follow_up: boolean | null
          outcome_key: string
          result_status: string | null
          sort_order: number | null
        }
        Insert: {
          activity_type: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          label: string
          needs_follow_up?: boolean | null
          outcome_key: string
          result_status?: string | null
          sort_order?: number | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          label?: string
          needs_follow_up?: boolean | null
          outcome_key?: string
          result_status?: string | null
          sort_order?: number | null
        }
        Relationships: []
      }
      activity_reschedule_reason_definitions: {
        Row: {
          activity_type: string
          created_at: string
          id: string
          is_active: boolean | null
          label: string
          sort_order: number | null
        }
        Insert: {
          activity_type: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          label: string
          sort_order?: number | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          label?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      audit_field_rules: {
        Row: {
          condition_json: Json
          created_at: string
          field_id: string
          id: string
          rule_type: string
        }
        Insert: {
          condition_json?: Json
          created_at?: string
          field_id: string
          id?: string
          rule_type: string
        }
        Update: {
          condition_json?: Json
          created_at?: string
          field_id?: string
          id?: string
          rule_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_field_rules_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "audit_fields"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_fields: {
        Row: {
          created_at: string
          field_type: string
          id: string
          is_active: boolean
          key: string
          label: string
          options_json: Json | null
          required: boolean
          sort_order: number
          template_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          field_type?: string
          id?: string
          is_active?: boolean
          key: string
          label: string
          options_json?: Json | null
          required?: boolean
          sort_order?: number
          template_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          field_type?: string
          id?: string
          is_active?: boolean
          key?: string
          label?: string
          options_json?: Json | null
          required?: boolean
          sort_order?: number
          template_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_fields_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "audit_template_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_instances: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          deal_id: string
          id: string
          status: string
          template_id: string
          template_version: number
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deal_id: string
          id?: string
          status?: string
          template_id: string
          template_version?: number
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string
          id?: string
          status?: string
          template_id?: string
          template_version?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_instances_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_instances_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "audit_template_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_template_definitions: {
        Row: {
          building_types: string[]
          created_at: string
          description: string | null
          fields: Json
          id: string
          is_active: boolean | null
          name: string
          parent_template_id: string | null
          payment_types: string[]
          scope_type_ids: string[]
          sort_order: number | null
          updated_at: string
          version: number
        }
        Insert: {
          building_types?: string[]
          created_at?: string
          description?: string | null
          fields?: Json
          id?: string
          is_active?: boolean | null
          name: string
          parent_template_id?: string | null
          payment_types?: string[]
          scope_type_ids?: string[]
          sort_order?: number | null
          updated_at?: string
          version?: number
        }
        Update: {
          building_types?: string[]
          created_at?: string
          description?: string | null
          fields?: Json
          id?: string
          is_active?: boolean | null
          name?: string
          parent_template_id?: string | null
          payment_types?: string[]
          scope_type_ids?: string[]
          sort_order?: number | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "audit_template_definitions_parent_template_id_fkey"
            columns: ["parent_template_id"]
            isOneToOne: false
            referencedRelation: "audit_template_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_values: {
        Row: {
          created_at: string
          field_id: string
          id: string
          instance_id: string
          updated_at: string
          value_json: Json | null
        }
        Insert: {
          created_at?: string
          field_id: string
          id?: string
          instance_id: string
          updated_at?: string
          value_json?: Json | null
        }
        Update: {
          created_at?: string
          field_id?: string
          id?: string
          instance_id?: string
          updated_at?: string
          value_json?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_values_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "audit_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_values_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "audit_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      audits: {
        Row: {
          auditor_id: string | null
          building_area: number | null
          building_type: string | null
          completed_date: string | null
          created_at: string
          deal_id: string
          electrical_capacity: string | null
          heating_system_current: string | null
          id: string
          insulation_status: string | null
          notes: string | null
          results: Json | null
          roof_type: string | null
          scheduled_date: string | null
          status: string
          updated_at: string
        }
        Insert: {
          auditor_id?: string | null
          building_area?: number | null
          building_type?: string | null
          completed_date?: string | null
          created_at?: string
          deal_id: string
          electrical_capacity?: string | null
          heating_system_current?: string | null
          id?: string
          insulation_status?: string | null
          notes?: string | null
          results?: Json | null
          roof_type?: string | null
          scheduled_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          auditor_id?: string | null
          building_area?: number | null
          building_type?: string | null
          completed_date?: string | null
          created_at?: string
          deal_id?: string
          electrical_capacity?: string | null
          heating_system_current?: string | null
          id?: string
          insulation_status?: string | null
          notes?: string | null
          results?: Json | null
          roof_type?: string | null
          scheduled_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "audits_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_rules: {
        Row: {
          action_config: Json | null
          action_type: string
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          trigger_type: string
          trigger_value: string | null
        }
        Insert: {
          action_config?: Json | null
          action_type: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          trigger_type: string
          trigger_value?: string | null
        }
        Update: {
          action_config?: Json | null
          action_type?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          trigger_type?: string
          trigger_value?: string | null
        }
        Relationships: []
      }
      checklist_run_items: {
        Row: {
          id: string
          is_required: boolean
          item_id: string
          label: string
          note: string | null
          run_id: string
          sort_order: number
          status: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: string
          is_required?: boolean
          item_id: string
          label: string
          note?: string | null
          run_id: string
          sort_order?: number
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          is_required?: boolean
          item_id?: string
          label?: string
          note?: string | null
          run_id?: string
          sort_order?: number
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_run_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "checklist_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_run_items_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "checklist_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_runs: {
        Row: {
          activity_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          deal_id: string | null
          id: string
          status: string
          template_id: string
        }
        Insert: {
          activity_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          id?: string
          status?: string
          template_id: string
        }
        Update: {
          activity_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          id?: string
          status?: string
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_runs_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_runs_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_runs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_template_items: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_required: boolean
          label: string
          sort_order: number
          template_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_required?: boolean
          label: string
          sort_order?: number
          template_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_required?: boolean
          label?: string
          sort_order?: number
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          address: string | null
          assigned_to: string | null
          city: string | null
          client_type: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          nip: string | null
          notes: string | null
          postal_code: string | null
          region: string | null
          status: string
          tags: string[] | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          assigned_to?: string | null
          city?: string | null
          client_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          nip?: string | null
          notes?: string | null
          postal_code?: string | null
          region?: string | null
          status?: string
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          assigned_to?: string | null
          city?: string | null
          client_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          nip?: string | null
          notes?: string | null
          postal_code?: string | null
          region?: string | null
          status?: string
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      comments: {
        Row: {
          client_id: string | null
          content: string
          created_at: string
          created_by: string | null
          deal_id: string | null
          id: string
          is_private: boolean | null
          project_id: string | null
          ticket_id: string | null
        }
        Insert: {
          client_id?: string | null
          content: string
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          id?: string
          is_private?: boolean | null
          project_id?: string | null
          ticket_id?: string | null
        }
        Update: {
          client_id?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          id?: string
          is_private?: boolean | null
          project_id?: string | null
          ticket_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "service_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_emails: {
        Row: {
          contact_id: string
          created_at: string
          email: string
          id: string
          label: string | null
        }
        Insert: {
          contact_id: string
          created_at?: string
          email: string
          id?: string
          label?: string | null
        }
        Update: {
          contact_id?: string
          created_at?: string
          email?: string
          id?: string
          label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_emails_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_phones: {
        Row: {
          contact_id: string
          created_at: string
          description: string | null
          id: string
          label: string | null
          phone: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          description?: string | null
          id?: string
          label?: string | null
          phone: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          description?: string | null
          id?: string
          label?: string | null
          phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_phones_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          client_id: string
          created_at: string
          email: string | null
          first_name: string
          id: string
          is_primary: boolean | null
          last_name: string
          notes: string | null
          phone: string | null
          position: string | null
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          email?: string | null
          first_name: string
          id?: string
          is_primary?: boolean | null
          last_name?: string
          notes?: string | null
          phone?: string | null
          position?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          email?: string | null
          first_name?: string
          id?: string
          is_primary?: boolean | null
          last_name?: string
          notes?: string | null
          phone?: string | null
          position?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_audits: {
        Row: {
          completed_at: string | null
          created_at: string
          deal_id: string
          field_values: Json
          id: string
          status: string
          template_id: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          deal_id: string
          field_values?: Json
          id?: string
          status?: string
          template_id: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          deal_id?: string
          field_values?: Json
          id?: string
          status?: string
          template_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_audits_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_audits_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "audit_template_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_checklist_items: {
        Row: {
          checked: boolean
          checked_at: string | null
          checked_by: string | null
          checklist_id: string
          created_at: string
          definition_id: string | null
          id: string
          required: boolean
          sort_order: number
          title: string
        }
        Insert: {
          checked?: boolean
          checked_at?: string | null
          checked_by?: string | null
          checklist_id: string
          created_at?: string
          definition_id?: string | null
          id?: string
          required?: boolean
          sort_order?: number
          title: string
        }
        Update: {
          checked?: boolean
          checked_at?: string | null
          checked_by?: string | null
          checklist_id?: string
          created_at?: string
          definition_id?: string | null
          id?: string
          required?: boolean
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_checklist_items_checklist_id_fkey"
            columns: ["checklist_id"]
            isOneToOne: false
            referencedRelation: "deal_checklists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_checklist_items_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "stage_checklist_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_checklists: {
        Row: {
          automation_id: string
          completed_at: string | null
          created_at: string
          deal_id: string
          id: string
          status: string
        }
        Insert: {
          automation_id: string
          completed_at?: string | null
          created_at?: string
          deal_id: string
          id?: string
          status?: string
        }
        Update: {
          automation_id?: string
          completed_at?: string | null
          created_at?: string
          deal_id?: string
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_checklists_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "stage_automation_config"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_checklists_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_custom_field_definitions: {
        Row: {
          created_at: string
          field_type: string
          id: string
          is_active: boolean | null
          name: string
          options: Json | null
          show_inside: boolean | null
          show_on_card: boolean | null
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          field_type?: string
          id?: string
          is_active?: boolean | null
          name: string
          options?: Json | null
          show_inside?: boolean | null
          show_on_card?: boolean | null
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          field_type?: string
          id?: string
          is_active?: boolean | null
          name?: string
          options?: Json | null
          show_inside?: boolean | null
          show_on_card?: boolean | null
          sort_order?: number | null
        }
        Relationships: []
      }
      deal_custom_field_values: {
        Row: {
          created_at: string
          deal_id: string
          field_id: string
          id: string
          updated_at: string
          value: string | null
        }
        Insert: {
          created_at?: string
          deal_id: string
          field_id: string
          id?: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          created_at?: string
          deal_id?: string
          field_id?: string
          id?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deal_custom_field_values_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_custom_field_values_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "deal_custom_field_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_items: {
        Row: {
          created_at: string
          deal_id: string
          id: string
          name: string
          product_id: string | null
          quantity: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          deal_id: string
          id?: string
          name: string
          product_id?: string | null
          quantity?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          deal_id?: string
          id?: string
          name?: string
          product_id?: string | null
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "deal_items_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_wizard_config: {
        Row: {
          config: Json
          id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          config?: Json
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config?: Json
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      deals: {
        Row: {
          assigned_to: string | null
          client_id: string
          contact_id: string | null
          contract_signed_at: string | null
          contract_signed_by: string | null
          created_at: string
          currency: string | null
          deal_confidence: string
          deferred_from_stage_id: string | null
          deferred_reason: string | null
          deferred_until: string | null
          do_not_contact: boolean | null
          do_not_contact_until: string | null
          id: string
          install_window_confirmed: boolean
          installation_duration_days: number | null
          installation_start_date: string | null
          installation_team: string | null
          is_deferred: boolean | null
          lost_reason: string | null
          new_offer_in_progress: boolean
          next_action: string | null
          next_action_date: string | null
          notes: string | null
          on_hold_note: string | null
          on_hold_reason: string | null
          on_hold_until: string | null
          payment_type: Json | null
          pipeline_id: string | null
          pipeline_stage_id: string | null
          planned_install_from: string | null
          planned_install_note: string | null
          planned_install_to: string | null
          planned_install_window: string | null
          property_id: string | null
          ready_to_invoice_note: string | null
          realization_enabled: boolean
          realization_priority: string | null
          realization_status: string
          scope_type: Database["public"]["Enums"]["scope_type"]
          scope_types: string[] | null
          source: string | null
          stage: Database["public"]["Enums"]["deal_stage"]
          status_changed_at: string | null
          status_changed_by: string | null
          title: string
          trello_board_id: string | null
          trello_card_id: string | null
          updated_at: string
          value: number | null
          vat_rate: number | null
        }
        Insert: {
          assigned_to?: string | null
          client_id: string
          contact_id?: string | null
          contract_signed_at?: string | null
          contract_signed_by?: string | null
          created_at?: string
          currency?: string | null
          deal_confidence?: string
          deferred_from_stage_id?: string | null
          deferred_reason?: string | null
          deferred_until?: string | null
          do_not_contact?: boolean | null
          do_not_contact_until?: string | null
          id?: string
          install_window_confirmed?: boolean
          installation_duration_days?: number | null
          installation_start_date?: string | null
          installation_team?: string | null
          is_deferred?: boolean | null
          lost_reason?: string | null
          new_offer_in_progress?: boolean
          next_action?: string | null
          next_action_date?: string | null
          notes?: string | null
          on_hold_note?: string | null
          on_hold_reason?: string | null
          on_hold_until?: string | null
          payment_type?: Json | null
          pipeline_id?: string | null
          pipeline_stage_id?: string | null
          planned_install_from?: string | null
          planned_install_note?: string | null
          planned_install_to?: string | null
          planned_install_window?: string | null
          property_id?: string | null
          ready_to_invoice_note?: string | null
          realization_enabled?: boolean
          realization_priority?: string | null
          realization_status?: string
          scope_type?: Database["public"]["Enums"]["scope_type"]
          scope_types?: string[] | null
          source?: string | null
          stage?: Database["public"]["Enums"]["deal_stage"]
          status_changed_at?: string | null
          status_changed_by?: string | null
          title: string
          trello_board_id?: string | null
          trello_card_id?: string | null
          updated_at?: string
          value?: number | null
          vat_rate?: number | null
        }
        Update: {
          assigned_to?: string | null
          client_id?: string
          contact_id?: string | null
          contract_signed_at?: string | null
          contract_signed_by?: string | null
          created_at?: string
          currency?: string | null
          deal_confidence?: string
          deferred_from_stage_id?: string | null
          deferred_reason?: string | null
          deferred_until?: string | null
          do_not_contact?: boolean | null
          do_not_contact_until?: string | null
          id?: string
          install_window_confirmed?: boolean
          installation_duration_days?: number | null
          installation_start_date?: string | null
          installation_team?: string | null
          is_deferred?: boolean | null
          lost_reason?: string | null
          new_offer_in_progress?: boolean
          next_action?: string | null
          next_action_date?: string | null
          notes?: string | null
          on_hold_note?: string | null
          on_hold_reason?: string | null
          on_hold_until?: string | null
          payment_type?: Json | null
          pipeline_id?: string | null
          pipeline_stage_id?: string | null
          planned_install_from?: string | null
          planned_install_note?: string | null
          planned_install_to?: string | null
          planned_install_window?: string | null
          property_id?: string | null
          ready_to_invoice_note?: string | null
          realization_enabled?: boolean
          realization_priority?: string | null
          realization_status?: string
          scope_type?: Database["public"]["Enums"]["scope_type"]
          scope_types?: string[] | null
          source?: string | null
          stage?: Database["public"]["Enums"]["deal_stage"]
          status_changed_at?: string | null
          status_changed_by?: string | null
          title?: string
          trello_board_id?: string | null
          trello_card_id?: string | null
          updated_at?: string
          value?: number | null
          vat_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "deals_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_deferred_from_stage_id_fkey"
            columns: ["deferred_from_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_pipeline_stage_id_fkey"
            columns: ["pipeline_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      deferred_reasons: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          body: string
          created_at: string
          id: string
          name: string
          subject: string
          template_type: string
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          name: string
          subject: string
          template_type?: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          name?: string
          subject?: string
          template_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string | null
          deal_id: string | null
          description: string | null
          entity_id: string | null
          entity_type: string | null
          event_date: string
          event_type: string
          id: string
          metadata: Json | null
          project_id: string | null
          title: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          description?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_date?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          project_id?: string | null
          title: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          description?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_date?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          project_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      file_category_definitions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      files: {
        Row: {
          category: string
          client_id: string | null
          created_at: string
          deal_id: string | null
          id: string
          label: string | null
          mime_type: string | null
          name: string
          offer_id: string | null
          project_id: string | null
          size_bytes: number | null
          storage_path: string
          ticket_id: string | null
          uploaded_by: string | null
        }
        Insert: {
          category?: string
          client_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          label?: string | null
          mime_type?: string | null
          name: string
          offer_id?: string | null
          project_id?: string | null
          size_bytes?: number | null
          storage_path: string
          ticket_id?: string | null
          uploaded_by?: string | null
        }
        Update: {
          category?: string
          client_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          label?: string | null
          mime_type?: string | null
          name?: string
          offer_id?: string | null
          project_id?: string | null
          size_bytes?: number | null
          storage_path?: string
          ticket_id?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "files_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "files_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "files_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "files_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "service_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string | null
          deal_id: string
          due_date: string | null
          gross_amount: number
          id: string
          invoice_number: string | null
          invoice_type: string
          issue_date: string
          items: Json | null
          net_amount: number
          notes: string | null
          paid_amount: number | null
          payment_method: string | null
          sale_date: string | null
          status: string
          updated_at: string
          vat_rate: number | null
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id: string
          due_date?: string | null
          gross_amount?: number
          id?: string
          invoice_number?: string | null
          invoice_type?: string
          issue_date?: string
          items?: Json | null
          net_amount?: number
          notes?: string | null
          paid_amount?: number | null
          payment_method?: string | null
          sale_date?: string | null
          status?: string
          updated_at?: string
          vat_rate?: number | null
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string
          due_date?: string | null
          gross_amount?: number
          id?: string
          invoice_number?: string | null
          invoice_type?: string
          issue_date?: string
          items?: Json | null
          net_amount?: number
          notes?: string | null
          paid_amount?: number | null
          payment_method?: string | null
          sale_date?: string | null
          status?: string
          updated_at?: string
          vat_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      lost_reasons: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      offer_templates: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean | null
          items_template: Json
          name: string
          optional_items: Json
          options: Json
          sort_order: number | null
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          items_template?: Json
          name: string
          optional_items?: Json
          options?: Json
          sort_order?: number | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          items_template?: Json
          name?: string
          optional_items?: Json
          options?: Json
          sort_order?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      offers: {
        Row: {
          advisor_name: string | null
          client_name: string | null
          created_at: string
          created_by: string | null
          deal_id: string
          device_config: Json | null
          id: string
          include_price: boolean | null
          investment_address: string | null
          items: Json
          margin_percent: number | null
          offer_number: string | null
          optional_items_selected: Json | null
          pdf_url: string | null
          sent_at: string | null
          sent_by: string | null
          show_price_net: boolean | null
          sort_order: number
          status: string
          template_id: string | null
          title: string
          total_gross: number | null
          total_net: number | null
          updated_at: string
          validity_days: number | null
          version: number
        }
        Insert: {
          advisor_name?: string | null
          client_name?: string | null
          created_at?: string
          created_by?: string | null
          deal_id: string
          device_config?: Json | null
          id?: string
          include_price?: boolean | null
          investment_address?: string | null
          items?: Json
          margin_percent?: number | null
          offer_number?: string | null
          optional_items_selected?: Json | null
          pdf_url?: string | null
          sent_at?: string | null
          sent_by?: string | null
          show_price_net?: boolean | null
          sort_order?: number
          status?: string
          template_id?: string | null
          title: string
          total_gross?: number | null
          total_net?: number | null
          updated_at?: string
          validity_days?: number | null
          version?: number
        }
        Update: {
          advisor_name?: string | null
          client_name?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string
          device_config?: Json | null
          id?: string
          include_price?: boolean | null
          investment_address?: string | null
          items?: Json
          margin_percent?: number | null
          offer_number?: string | null
          optional_items_selected?: Json | null
          pdf_url?: string | null
          sent_at?: string | null
          sent_by?: string | null
          show_price_net?: boolean | null
          sort_order?: number
          status?: string
          template_id?: string | null
          title?: string
          total_gross?: number | null
          total_net?: number | null
          updated_at?: string
          validity_days?: number | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "offers_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "offer_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_stages: {
        Row: {
          color: string | null
          created_at: string
          id: string
          is_loss: boolean | null
          is_win: boolean | null
          name: string
          pipeline_id: string
          sort_order: number | null
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          is_loss?: boolean | null
          is_win?: boolean | null
          name: string
          pipeline_id: string
          sort_order?: number | null
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          is_loss?: boolean | null
          is_win?: boolean | null
          name?: string
          pipeline_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      pipelines: {
        Row: {
          created_at: string
          id: string
          is_default: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      prefinancing_info: {
        Row: {
          application_date: string | null
          application_number: string | null
          bank_account: string | null
          bank_name: string | null
          created_at: string
          deal_id: string
          documents: Json | null
          granted_amount: number | null
          id: string
          notes: string | null
          own_contribution: number | null
          prefinancing_percent: number | null
          program_name: string
          requested_amount: number | null
          status: string
          updated_at: string
        }
        Insert: {
          application_date?: string | null
          application_number?: string | null
          bank_account?: string | null
          bank_name?: string | null
          created_at?: string
          deal_id: string
          documents?: Json | null
          granted_amount?: number | null
          id?: string
          notes?: string | null
          own_contribution?: number | null
          prefinancing_percent?: number | null
          program_name?: string
          requested_amount?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          application_date?: string | null
          application_number?: string | null
          bank_account?: string | null
          bank_name?: string | null
          created_at?: string
          deal_id?: string
          documents?: Json | null
          granted_amount?: number | null
          id?: string
          notes?: string | null
          own_contribution?: number | null
          prefinancing_percent?: number | null
          program_name?: string
          requested_amount?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prefinancing_info_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      procurement_items: {
        Row: {
          created_at: string
          deal_id: string
          eta_date: string | null
          id: string
          is_active: boolean
          source_offer_id: string | null
          status: string
          supplier_note: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          deal_id: string
          eta_date?: string | null
          id?: string
          is_active?: boolean
          source_offer_id?: string | null
          status?: string
          supplier_note?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deal_id?: string
          eta_date?: string | null
          id?: string
          is_active?: boolean
          source_offer_id?: string | null
          status?: string
          supplier_note?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "procurement_items_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procurement_items_source_offer_id_fkey"
            columns: ["source_offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string | null
          category: string
          created_at: string
          default_price: number | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          power: string | null
          sort_order: number | null
          tags: string[] | null
          type: string
          updated_at: string
        }
        Insert: {
          brand?: string | null
          category?: string
          created_at?: string
          default_price?: number | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          power?: string | null
          sort_order?: number | null
          tags?: string[] | null
          type?: string
          updated_at?: string
        }
        Update: {
          brand?: string | null
          category?: string
          created_at?: string
          default_price?: number | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          power?: string | null
          sort_order?: number | null
          tags?: string[] | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          assigned_to: string | null
          client_id: string
          created_at: string
          deal_id: string | null
          end_date: string | null
          id: string
          notes: string | null
          property_id: string | null
          scope_type: Database["public"]["Enums"]["scope_type"]
          stage: Database["public"]["Enums"]["project_stage"]
          start_date: string | null
          title: string
          trello_card_id: string | null
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          client_id: string
          created_at?: string
          deal_id?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          property_id?: string | null
          scope_type?: Database["public"]["Enums"]["scope_type"]
          stage?: Database["public"]["Enums"]["project_stage"]
          start_date?: string | null
          title: string
          trello_card_id?: string | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          client_id?: string
          created_at?: string
          deal_id?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          property_id?: string | null
          scope_type?: Database["public"]["Enums"]["scope_type"]
          stage?: Database["public"]["Enums"]["project_stage"]
          start_date?: string | null
          title?: string
          trello_card_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      properties: {
        Row: {
          address: string
          city: string | null
          client_id: string
          created_at: string
          id: string
          label: string
          notes: string | null
          postal_code: string | null
        }
        Insert: {
          address: string
          city?: string | null
          client_id: string
          created_at?: string
          id?: string
          label?: string
          notes?: string | null
          postal_code?: string | null
        }
        Update: {
          address?: string
          city?: string | null
          client_id?: string
          created_at?: string
          id?: string
          label?: string
          notes?: string | null
          postal_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "properties_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      reaction_channels: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      reaction_outcomes: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      reaction_topics: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      realization_auto_task_templates: {
        Row: {
          activity_type: string
          assignee_group_id: string | null
          assignee_type: string
          assignee_user_id: string | null
          created_at: string
          due_offset_days: number
          due_time: string
          financing_types: string[]
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        Insert: {
          activity_type?: string
          assignee_group_id?: string | null
          assignee_type?: string
          assignee_user_id?: string | null
          created_at?: string
          due_offset_days?: number
          due_time?: string
          financing_types?: string[]
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          activity_type?: string
          assignee_group_id?: string | null
          assignee_type?: string
          assignee_user_id?: string | null
          created_at?: string
          due_offset_days?: number
          due_time?: string
          financing_types?: string[]
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      reminders: {
        Row: {
          created_at: string
          deal_id: string | null
          id: string
          is_read: boolean | null
          project_id: string | null
          remind_at: string
          ticket_id: string | null
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          deal_id?: string | null
          id?: string
          is_read?: boolean | null
          project_id?: string | null
          remind_at: string
          ticket_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          deal_id?: string | null
          id?: string
          is_read?: boolean | null
          project_id?: string | null
          remind_at?: string
          ticket_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminders_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "service_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          can_create: boolean
          can_delete: boolean
          can_edit: boolean
          can_view: boolean
          created_at: string
          id: string
          module: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        Insert: {
          can_create?: boolean
          can_delete?: boolean
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          module: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          can_create?: boolean
          can_delete?: boolean
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          module?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      saved_filters: {
        Row: {
          conditions: Json
          created_at: string
          created_by: string
          id: string
          is_private: boolean
          logic_operator: string
          module: string
          name: string
          updated_at: string
        }
        Insert: {
          conditions?: Json
          created_at?: string
          created_by: string
          id?: string
          is_private?: boolean
          logic_operator?: string
          module?: string
          name: string
          updated_at?: string
        }
        Update: {
          conditions?: Json
          created_at?: string
          created_by?: string
          id?: string
          is_private?: boolean
          logic_operator?: string
          module?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      scope_type_definitions: {
        Row: {
          color: string
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          scope_group: string
          sort_order: number | null
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          scope_group?: string
          sort_order?: number | null
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          scope_group?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      service_tickets: {
        Row: {
          assigned_to: string | null
          client_id: string
          contact_id: string | null
          created_at: string
          description: string | null
          device_system: string | null
          id: string
          priority: Database["public"]["Enums"]["ticket_priority"]
          project_id: string | null
          property_id: string | null
          resolution: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          title: string
          trello_card_id: string | null
          updated_at: string
          visit_date: string | null
        }
        Insert: {
          assigned_to?: string | null
          client_id: string
          contact_id?: string | null
          created_at?: string
          description?: string | null
          device_system?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["ticket_priority"]
          project_id?: string | null
          property_id?: string | null
          resolution?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          title: string
          trello_card_id?: string | null
          updated_at?: string
          visit_date?: string | null
        }
        Update: {
          assigned_to?: string | null
          client_id?: string
          contact_id?: string | null
          created_at?: string
          description?: string | null
          device_system?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["ticket_priority"]
          project_id?: string | null
          property_id?: string | null
          resolution?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          title?: string
          trello_card_id?: string | null
          updated_at?: string
          visit_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_tickets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_tickets_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_tickets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_tickets_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_automation_config: {
        Row: {
          automation_type: string
          created_at: string
          default_group_id: string | null
          due_days: number
          due_time: string
          enabled: boolean
          id: string
          stage_id: string
          updated_at: string
        }
        Insert: {
          automation_type: string
          created_at?: string
          default_group_id?: string | null
          due_days?: number
          due_time?: string
          enabled?: boolean
          id?: string
          stage_id: string
          updated_at?: string
        }
        Update: {
          automation_type?: string
          created_at?: string
          default_group_id?: string | null
          due_days?: number
          due_time?: string
          enabled?: boolean
          id?: string
          stage_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_automation_config_default_group_id_fkey"
            columns: ["default_group_id"]
            isOneToOne: false
            referencedRelation: "user_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stage_automation_config_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_checklist_definitions: {
        Row: {
          automation_id: string
          created_at: string
          financing_types: string[]
          hint: string | null
          id: string
          is_active: boolean
          required: boolean
          sort_order: number
          title: string
        }
        Insert: {
          automation_id: string
          created_at?: string
          financing_types?: string[]
          hint?: string | null
          id?: string
          is_active?: boolean
          required?: boolean
          sort_order?: number
          title: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          financing_types?: string[]
          hint?: string | null
          id?: string
          is_active?: boolean
          required?: boolean
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_checklist_definitions_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "stage_automation_config"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_task_definitions: {
        Row: {
          automation_id: string
          created_at: string
          due_days: number
          due_time: string
          financing_types: string[]
          group_id: string | null
          id: string
          is_active: boolean
          sort_order: number
          task_type: string
          title: string | null
        }
        Insert: {
          automation_id: string
          created_at?: string
          due_days?: number
          due_time?: string
          financing_types?: string[]
          group_id?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          task_type?: string
          title?: string | null
        }
        Update: {
          automation_id?: string
          created_at?: string
          due_days?: number
          due_time?: string
          financing_types?: string[]
          group_id?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          task_type?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stage_task_definitions_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "stage_automation_config"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stage_task_definitions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "user_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      subsidy_cases: {
        Row: {
          advance_received_at: string | null
          agreement_received_at: string | null
          created_at: string
          deal_id: string
          disposition_sent_at: string | null
          disposition_signed_at: string | null
          id: string
          is_active: boolean
          notes: string | null
          operator_visit_at: string | null
          subsidy_stage: string
          updated_at: string
          wod_status: string
          wod_submitted_at: string | null
        }
        Insert: {
          advance_received_at?: string | null
          agreement_received_at?: string | null
          created_at?: string
          deal_id: string
          disposition_sent_at?: string | null
          disposition_signed_at?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          operator_visit_at?: string | null
          subsidy_stage?: string
          updated_at?: string
          wod_status?: string
          wod_submitted_at?: string | null
        }
        Update: {
          advance_received_at?: string | null
          agreement_received_at?: string | null
          created_at?: string
          deal_id?: string
          disposition_sent_at?: string | null
          disposition_signed_at?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          operator_visit_at?: string | null
          subsidy_stage?: string
          updated_at?: string
          wod_status?: string
          wod_submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subsidy_cases_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: true
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      subsidy_wops: {
        Row: {
          case_id: string
          created_at: string
          id: string
          is_active: boolean
          own_contribution_expected: number | null
          own_contribution_paid: number
          paid_note: string | null
          settled_at: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          wop_no: number
        }
        Insert: {
          case_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          own_contribution_expected?: number | null
          own_contribution_paid?: number
          paid_note?: string | null
          settled_at?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          wop_no?: number
        }
        Update: {
          case_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          own_contribution_expected?: number | null
          own_contribution_paid?: number
          paid_note?: string | null
          settled_at?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          wop_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "subsidy_wops_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "subsidy_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      task_type_definitions: {
        Row: {
          behavior: string
          checklist_template_id: string | null
          created_at: string
          default_due_days: number | null
          default_time: string | null
          icon: string | null
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          behavior?: string
          checklist_template_id?: string | null
          created_at?: string
          default_due_days?: number | null
          default_time?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          behavior?: string
          checklist_template_id?: string | null
          created_at?: string
          default_due_days?: number | null
          default_time?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "task_type_definitions_checklist_template_id_fkey"
            columns: ["checklist_template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          deal_id: string | null
          description: string | null
          due_date: string | null
          id: string
          is_completed: boolean | null
          project_id: string | null
          sort_order: number | null
          ticket_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          deal_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          is_completed?: boolean | null
          project_id?: string | null
          sort_order?: number | null
          ticket_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          deal_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          is_completed?: boolean | null
          project_id?: string | null
          sort_order?: number | null
          ticket_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "service_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_settings: {
        Row: {
          access_token: string | null
          board_mappings: Json | null
          created_at: string
          id: string
          list_stage_mappings: Json | null
          updated_at: string
          user_id: string
          webhook_id: string | null
        }
        Insert: {
          access_token?: string | null
          board_mappings?: Json | null
          created_at?: string
          id?: string
          list_stage_mappings?: Json | null
          updated_at?: string
          user_id: string
          webhook_id?: string | null
        }
        Update: {
          access_token?: string | null
          board_mappings?: Json | null
          created_at?: string
          id?: string
          list_stage_mappings?: Json | null
          updated_at?: string
          user_id?: string
          webhook_id?: string | null
        }
        Relationships: []
      }
      user_group_members: {
        Row: {
          created_at: string
          group_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "user_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      user_groups: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_direct: { Args: { _user_id: string }; Returns: boolean }
      no_admin_exists: { Args: never; Returns: boolean }
    }
    Enums: {
      activity_type:
        | "note"
        | "call"
        | "email"
        | "visit"
        | "status_change"
        | "file_upload"
        | "system"
        | "meeting"
        | "task"
        | "deadline"
        | "lunch"
        | "measurement"
        | "offer_preparation"
        | "follow_up"
        | "contract_preparation"
        | "invoice_issue"
      app_role:
        | "admin"
        | "office_sales"
        | "project_manager"
        | "technician"
        | "service_coordinator"
        | "telefonistka"
        | "handlowiec"
        | "specjalista_dotacji"
        | "umowy_faktury"
        | "koordynator_zamowien"
        | "ekipa_montazowa"
      deal_stage:
        | "new_lead"
        | "contacted"
        | "site_visit"
        | "offer_sent"
        | "negotiation"
        | "won"
        | "lost"
      project_stage:
        | "planning"
        | "procurement"
        | "installation"
        | "commissioning"
        | "handover"
        | "completed"
      scope_type:
        | "heat_source"
        | "windows"
        | "doors"
        | "hrv"
        | "plumbing"
        | "thermomodernization"
        | "other"
      ticket_priority: "low" | "medium" | "high" | "urgent"
      ticket_status: "open" | "in_progress" | "waiting" | "resolved" | "closed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      activity_type: [
        "note",
        "call",
        "email",
        "visit",
        "status_change",
        "file_upload",
        "system",
        "meeting",
        "task",
        "deadline",
        "lunch",
        "measurement",
        "offer_preparation",
        "follow_up",
        "contract_preparation",
        "invoice_issue",
      ],
      app_role: [
        "admin",
        "office_sales",
        "project_manager",
        "technician",
        "service_coordinator",
        "telefonistka",
        "handlowiec",
        "specjalista_dotacji",
        "umowy_faktury",
        "koordynator_zamowien",
        "ekipa_montazowa",
      ],
      deal_stage: [
        "new_lead",
        "contacted",
        "site_visit",
        "offer_sent",
        "negotiation",
        "won",
        "lost",
      ],
      project_stage: [
        "planning",
        "procurement",
        "installation",
        "commissioning",
        "handover",
        "completed",
      ],
      scope_type: [
        "heat_source",
        "windows",
        "doors",
        "hrv",
        "plumbing",
        "thermomodernization",
        "other",
      ],
      ticket_priority: ["low", "medium", "high", "urgent"],
      ticket_status: ["open", "in_progress", "waiting", "resolved", "closed"],
    },
  },
} as const
