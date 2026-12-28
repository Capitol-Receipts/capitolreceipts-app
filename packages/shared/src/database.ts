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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_log: {
        Row: {
          action: string
          admin: string
          admin_id: string | null
          after: Json | null
          at: string
          before: Json | null
          detail: Json | null
          id: number
          reason: string | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin: string
          admin_id?: string | null
          after?: Json | null
          at?: string
          before?: Json | null
          detail?: Json | null
          id?: never
          reason?: string | null
          source?: string | null
        }
        Update: {
          action?: string
          admin?: string
          admin_id?: string | null
          after?: Json | null
          at?: string
          before?: Json | null
          detail?: Json | null
          id?: never
          reason?: string | null
          source?: string | null
        }
        Relationships: []
      }
      admin_user_notes: {
        Row: {
          admin: string
          body: string
          created_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin: string
          body: string
          created_at?: string
          id?: never
          user_id: string
        }
        Update: {
          admin?: string
          body?: string
          created_at?: string
          id?: never
          user_id?: string
        }
        Relationships: []
      }
      admins: {
        Row: {
          added_at: string
          email: string
          role: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          email: string
          role?: string
        }
        Update: {
          added_at?: string
          email?: string
          role?: string
        }
        Relationships: []
      }
      alert_log: {
        Row: {
          last_sent: string | null
          state: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_sent?: string | null
          state?: NonNullable<Json>
          user_id: string
        }
        Update: {
          last_sent?: string | null
          state?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      app_daily_metrics: {
        Row: {
          active_users: number
          app: string
          churned_mrr_cents: number
          computed_at: string
          date: string
          mrr_cents: number
          new_mrr_cents: number
          new_signups: number
          paying_customers: number
          refunds_cents: number
          spend_cents: number
          tickets_open: number
          trials_started: number
        }
        ComputedFields: never
        Insert: {
          active_users?: number
          app?: string
          churned_mrr_cents?: number
          computed_at?: string
          date: string
          mrr_cents?: number
          new_mrr_cents?: number
          new_signups?: number
          paying_customers?: number
          refunds_cents?: number
          spend_cents?: number
          tickets_open?: number
          trials_started?: number
        }
        Update: {
          active_users?: number
          app?: string
          churned_mrr_cents?: number
          computed_at?: string
          date?: string
          mrr_cents?: number
          new_mrr_cents?: number
          new_signups?: number
          paying_customers?: number
          refunds_cents?: number
          spend_cents?: number
          tickets_open?: number
          trials_started?: number
        }
        Relationships: []
      }
      app_meta: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      apple_tokens: {
        Row: {
          client_id: string
          refresh_token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          refresh_token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string
          refresh_token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      appointees: {
        Row: {
          detail: NonNullable<Json>
          id: string
          indexable: boolean
          light: NonNullable<Json>
          name: string
          ord: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          detail?: NonNullable<Json>
          id: string
          indexable?: boolean
          light: NonNullable<Json>
          name: string
          ord?: number | null
          updated_at?: string
        }
        Update: {
          detail?: NonNullable<Json>
          id?: string
          indexable?: boolean
          light?: NonNullable<Json>
          name?: string
          ord?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      billing_email_log: {
        Row: {
          event_id: string
          kind: string
          sent_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          event_id: string
          kind: string
          sent_at?: string
          user_id?: string | null
        }
        Update: {
          event_id?: string
          kind?: string
          sent_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bills: {
        Row: {
          became_law: string | null
          bill_type: string
          congress: number
          detail: NonNullable<Json>
          indexable: boolean
          key: string
          light: NonNullable<Json>
          number: number
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          became_law?: string | null
          bill_type: string
          congress: number
          detail?: NonNullable<Json>
          indexable?: boolean
          key: string
          light: NonNullable<Json>
          number: number
          title?: string | null
          updated_at?: string
        }
        Update: {
          became_law?: string | null
          bill_type?: string
          congress?: number
          detail?: NonNullable<Json>
          indexable?: boolean
          key?: string
          light?: NonNullable<Json>
          number?: number
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          budget_cents: number | null
          channel: string
          created_at: string
          creative_url: string | null
          daily_budget_cents: number | null
          end_date: string | null
          id: string
          name: string
          objective: string | null
          owner: string | null
          platform: string | null
          start_date: string | null
          status: string
          target_cac_cents: number | null
          utm_campaign: string | null
        }
        ComputedFields: never
        Insert: {
          budget_cents?: number | null
          channel?: string
          created_at?: string
          creative_url?: string | null
          daily_budget_cents?: number | null
          end_date?: string | null
          id?: string
          name: string
          objective?: string | null
          owner?: string | null
          platform?: string | null
          start_date?: string | null
          status?: string
          target_cac_cents?: number | null
          utm_campaign?: string | null
        }
        Update: {
          budget_cents?: number | null
          channel?: string
          created_at?: string
          creative_url?: string | null
          daily_budget_cents?: number | null
          end_date?: string | null
          id?: string
          name?: string
          objective?: string | null
          owner?: string | null
          platform?: string | null
          start_date?: string | null
          status?: string
          target_cac_cents?: number | null
          utm_campaign?: string | null
        }
        Relationships: []
      }
      careers: {
        Row: {
          detail: NonNullable<Json>
          id: string
          light: NonNullable<Json>
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          detail?: NonNullable<Json>
          id: string
          light: NonNullable<Json>
          name: string
          updated_at?: string
        }
        Update: {
          detail?: NonNullable<Json>
          id?: string
          light?: NonNullable<Json>
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      caucuses: {
        Row: {
          data: NonNullable<Json>
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      committees: {
        Row: {
          data: NonNullable<Json>
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          data: NonNullable<Json>
          id: string
          indexable: boolean
          name: string
          score: number | null
          tickers: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          indexable?: boolean
          name: string
          score?: number | null
          tickers?: string[] | null
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          indexable?: boolean
          name?: string
          score?: number | null
          tickers?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      congress_votes: {
        Row: {
          chamber: string
          congress: number
          data: NonNullable<Json>
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chamber: string
          congress: number
          data: NonNullable<Json>
          id: string
          updated_at?: string
        }
        Update: {
          chamber?: string
          congress?: number
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      corrections: {
        Row: {
          after: string | null
          before: string | null
          created_at: string
          fixed_on: string
          id: number
          page: string | null
          what: string
        }
        ComputedFields: never
        Insert: {
          after?: string | null
          before?: string | null
          created_at?: string
          fixed_on?: string
          id?: never
          page?: string | null
          what: string
        }
        Update: {
          after?: string | null
          before?: string | null
          created_at?: string
          fixed_on?: string
          id?: never
          page?: string | null
          what?: string
        }
        Relationships: []
      }
      email_template_overrides: {
        Row: {
          body: string | null
          key: string
          subject: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          key: string
          subject?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string | null
          key?: string
          subject?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ethics_matters: {
        Row: {
          data: NonNullable<Json>
          id: string
          indexable: boolean
          ord: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          indexable?: boolean
          ord?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          indexable?: boolean
          ord?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      judges: {
        Row: {
          active: boolean | null
          conf: string | null
          court: string | null
          data: NonNullable<Json>
          id: string
          name: string
          party: string | null
          pres: string | null
          senior: boolean | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          conf?: string | null
          court?: string | null
          data: NonNullable<Json>
          id: string
          name: string
          party?: string | null
          pres?: string | null
          senior?: boolean | null
          updated_at?: string
        }
        Update: {
          active?: boolean | null
          conf?: string | null
          court?: string | null
          data?: NonNullable<Json>
          id?: string
          name?: string
          party?: string | null
          pres?: string | null
          senior?: boolean | null
          updated_at?: string
        }
        Relationships: []
      }
      light_cache: {
        Row: {
          kind: string
          payload: NonNullable<Json>
          payload_json: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          payload: NonNullable<Json>
          payload_json?: Json | null
          updated_at?: string
        }
        Update: {
          kind?: string
          payload?: NonNullable<Json>
          payload_json?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      lobby_clients: {
        Row: {
          detail: NonNullable<Json>
          id: string
          indexable: boolean
          light: NonNullable<Json>
          name: string
          spend: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          detail?: NonNullable<Json>
          id: string
          indexable?: boolean
          light: NonNullable<Json>
          name: string
          spend?: number | null
          updated_at?: string
        }
        Update: {
          detail?: NonNullable<Json>
          id?: string
          indexable?: boolean
          light?: NonNullable<Json>
          name?: string
          spend?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      lobby_firms: {
        Row: {
          data: NonNullable<Json>
          id: string
          income: number | null
          indexable: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          income?: number | null
          indexable?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          income?: number | null
          indexable?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketing_spend_daily: {
        Row: {
          campaign_id: string | null
          campaign_key: string
          clicks: number
          conversions: number
          currency: string
          date: string
          imported_at: string
          impressions: number
          platform: string
          source: string
          spend_cents: number
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          campaign_key?: string
          clicks?: number
          conversions?: number
          currency?: string
          date: string
          imported_at?: string
          impressions?: number
          platform: string
          source?: string
          spend_cents?: number
        }
        Update: {
          campaign_id?: string | null
          campaign_key?: string
          clicks?: number
          conversions?: number
          currency?: string
          date?: string
          imported_at?: string
          impressions?: number
          platform?: string
          source?: string
          spend_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketing_spend_daily_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      member_extras: {
        Row: {
          data: NonNullable<Json>
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      members: {
        Row: {
          chamber: string
          data: NonNullable<Json>
          district: number | null
          id: string
          lite: Json | null
          name: string
          ord: number | null
          party: string
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chamber: string
          data: NonNullable<Json>
          district?: number | null
          id: string
          lite?: never
          name: string
          ord?: number | null
          party: string
          state: string
          updated_at?: string
        }
        Update: {
          chamber?: string
          data?: NonNullable<Json>
          district?: number | null
          id?: string
          lite?: never
          name?: string
          ord?: number | null
          party?: string
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      nominations: {
        Row: {
          confirmed_on: string | null
          data: NonNullable<Json>
          id: string
          name: string
          ord: number | null
          position: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmed_on?: string | null
          data: NonNullable<Json>
          id: string
          name: string
          ord?: number | null
          position?: string | null
          updated_at?: string
        }
        Update: {
          confirmed_on?: string | null
          data?: NonNullable<Json>
          id?: string
          name?: string
          ord?: number | null
          position?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      outside_groups: {
        Row: {
          data: NonNullable<Json>
          id: string
          indexable: boolean
          name: string
          total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          indexable?: boolean
          name: string
          total?: number | null
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          indexable?: boolean
          name?: string
          total?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      pacs: {
        Row: {
          category: string | null
          cycle_total: number | null
          detail: NonNullable<Json>
          fn: string | null
          id: string
          indexable: boolean
          light: NonNullable<Json>
          name: string
          total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          cycle_total?: number | null
          detail?: NonNullable<Json>
          fn?: never
          id: string
          indexable?: boolean
          light: NonNullable<Json>
          name: string
          total?: number | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          cycle_total?: number | null
          detail?: NonNullable<Json>
          fn?: never
          id?: string
          indexable?: boolean
          light?: NonNullable<Json>
          name?: string
          total?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      people: {
        Row: {
          detail: NonNullable<Json>
          first_year: number | null
          id: string
          last_year: number | null
          light: NonNullable<Json>
          name: string
          ord: number | null
          party: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          detail?: NonNullable<Json>
          first_year?: number | null
          id: string
          last_year?: number | null
          light: NonNullable<Json>
          name: string
          ord?: number | null
          party?: string | null
          updated_at?: string
        }
        Update: {
          detail?: NonNullable<Json>
          first_year?: number | null
          id?: string
          last_year?: number | null
          light?: NonNullable<Json>
          name?: string
          ord?: number | null
          party?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      photos: {
        Row: {
          id: string
          img: string
          ord: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          img: string
          ord?: number | null
          updated_at?: string
        }
        Update: {
          id?: string
          img?: string
          ord?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      portfolio_goals: {
        Row: {
          metric: string
          target: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          metric: string
          target: number
          updated_at?: string
        }
        Update: {
          metric?: string
          target?: number
          updated_at?: string
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          created_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          platform?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      races: {
        Row: {
          data: NonNullable<Json>
          district: number | null
          id: string
          office: string
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          district?: number | null
          id: string
          office: string
          state: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          district?: number | null
          id?: string
          office?: string
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          email: string | null
          id: number
          message: string
          note: string | null
          page: string | null
          replies: NonNullable<Json>
          resolved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: never
          message: string
          note?: string | null
          page?: string | null
          replies?: NonNullable<Json>
          resolved_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: never
          message?: string
          note?: string | null
          page?: string | null
          replies?: NonNullable<Json>
          resolved_at?: string | null
          status?: string
        }
        Relationships: []
      }
      roadmap_items: {
        Row: {
          area: string | null
          check_key: string | null
          check_ok: boolean | null
          checked_at: string | null
          created_at: string
          detail: string | null
          done_at: string | null
          id: string
          lane: string
          priority: string
          sort: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          check_key?: string | null
          check_ok?: boolean | null
          checked_at?: string | null
          created_at?: string
          detail?: string | null
          done_at?: string | null
          id?: string
          lane?: string
          priority?: string
          sort?: number
          title: string
          updated_at?: string
        }
        Update: {
          area?: string | null
          check_key?: string | null
          check_ok?: boolean | null
          checked_at?: string | null
          created_at?: string
          detail?: string | null
          done_at?: string | null
          id?: string
          lane?: string
          priority?: string
          sort?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      roll_calls: {
        Row: {
          bill: string | null
          chamber: string
          data: NonNullable<Json>
          id: string
          nays: number | null
          ord: number | null
          question: string | null
          result: string | null
          updated_at: string
          voted_on: string | null
          yeas: number | null
        }
        ComputedFields: never
        Insert: {
          bill?: string | null
          chamber: string
          data: NonNullable<Json>
          id: string
          nays?: number | null
          ord?: number | null
          question?: string | null
          result?: string | null
          updated_at?: string
          voted_on?: string | null
          yeas?: number | null
        }
        Update: {
          bill?: string | null
          chamber?: string
          data?: NonNullable<Json>
          id?: string
          nays?: number | null
          ord?: number | null
          question?: string | null
          result?: string | null
          updated_at?: string
          voted_on?: string | null
          yeas?: number | null
        }
        Relationships: []
      }
      sal_hub_announcements: {
        Row: {
          active: boolean
          body: string
          created_at: string
          id: string
          level: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          level?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          level?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_status: {
        Row: {
          alerted: boolean
          changed_at: string
          checked_at: string
          fails: number
          label: string
          last_error: string | null
          last_ms: number | null
          ok: boolean
          service: string
        }
        ComputedFields: never
        Insert: {
          alerted?: boolean
          changed_at?: string
          checked_at?: string
          fails?: number
          label: string
          last_error?: string | null
          last_ms?: number | null
          ok: boolean
          service: string
        }
        Update: {
          alerted?: boolean
          changed_at?: string
          checked_at?: string
          fails?: number
          label?: string
          last_error?: string | null
          last_ms?: number | null
          ok?: boolean
          service?: string
        }
        Relationships: []
      }
      signup_attribution: {
        Row: {
          click_ids: Json | null
          created_at: string
          landing_page: string | null
          referrer: string | null
          signup_source: string
          user_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          click_ids?: Json | null
          created_at?: string
          landing_page?: string | null
          referrer?: string | null
          signup_source: string
          user_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          click_ids?: Json | null
          created_at?: string
          landing_page?: string | null
          referrer?: string | null
          signup_source?: string
          user_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      signups: {
        Row: {
          created_at: string
          email: string
          id: number
          kind: string
          name: string | null
          note: string | null
          org: string | null
          status: string
          team_size: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: never
          kind: string
          name?: string | null
          note?: string | null
          org?: string | null
          status?: string
          team_size?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: never
          kind?: string
          name?: string | null
          note?: string | null
          org?: string | null
          status?: string
          team_size?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          period_end: string | null
          plan: string | null
          source: string
          status: string
          store_event_at: string | null
          store_ref: string | null
          stripe_customer: string | null
          stripe_sub: string | null
          trial_ends: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          period_end?: string | null
          plan?: string | null
          source?: string
          status: string
          store_event_at?: string | null
          store_ref?: string | null
          stripe_customer?: string | null
          stripe_sub?: string | null
          trial_ends?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          period_end?: string | null
          plan?: string | null
          source?: string
          status?: string
          store_event_at?: string | null
          store_ref?: string | null
          stripe_customer?: string | null
          stripe_sub?: string | null
          trial_ends?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_requests: {
        Row: {
          created_at: string
          email: string
          id: number
          ip_hash: string | null
          message: string
          name: string | null
          note: string | null
          page: string | null
          plan: string | null
          platform: string | null
          replies: NonNullable<Json>
          status: string
          topic: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: never
          ip_hash?: string | null
          message: string
          name?: string | null
          note?: string | null
          page?: string | null
          plan?: string | null
          platform?: string | null
          replies?: NonNullable<Json>
          status?: string
          topic?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: never
          ip_hash?: string | null
          message?: string
          name?: string | null
          note?: string | null
          page?: string | null
          plan?: string | null
          platform?: string | null
          replies?: NonNullable<Json>
          status?: string
          topic?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      trade_feed: {
        Row: {
          asset: string | null
          chamber: string | null
          comm: string | null
          district: number | null
          first_seen: string
          hi: number | null
          key: string
          kind: string | null
          lo: number | null
          member_id: string
          name: string | null
          owner: string | null
          party: string | null
          state: string | null
          tdate: string | null
          ticker: string | null
        }
        ComputedFields: never
        Insert: {
          asset?: string | null
          chamber?: string | null
          comm?: string | null
          district?: number | null
          first_seen?: string
          hi?: number | null
          key: string
          kind?: string | null
          lo?: number | null
          member_id: string
          name?: string | null
          owner?: string | null
          party?: string | null
          state?: string | null
          tdate?: string | null
          ticker?: string | null
        }
        Update: {
          asset?: string | null
          chamber?: string | null
          comm?: string | null
          district?: number | null
          first_seen?: string
          hi?: number | null
          key?: string
          kind?: string | null
          lo?: number | null
          member_id?: string
          name?: string | null
          owner?: string | null
          party?: string | null
          state?: string | null
          tdate?: string | null
          ticker?: string | null
        }
        Relationships: []
      }
      user_prefs: {
        Row: {
          alerts: NonNullable<Json>
          bills: string[]
          dist: number[] | null
          following: string[]
          home: string | null
          last_seen: string | null
          stocks: string[]
          updated_at: string
          user_id: string
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          alerts?: NonNullable<Json>
          bills?: string[]
          dist?: number[] | null
          following?: string[]
          home?: string | null
          last_seen?: string | null
          stocks?: string[]
          updated_at?: string
          user_id: string
          zip?: string | null
        }
        Update: {
          alerts?: NonNullable<Json>
          bills?: string[]
          dist?: number[] | null
          following?: string[]
          home?: string | null
          last_seen?: string | null
          stocks?: string[]
          updated_at?: string
          user_id?: string
          zip?: string | null
        }
        Relationships: []
      }
      vote_index: {
        Row: {
          bill_key: string | null
          chamber: string
          congress: number
          indexable: boolean
          key: string
          roll: number
          title: string | null
          updated_at: string
          voted_on: string | null
        }
        ComputedFields: never
        Insert: {
          bill_key?: string | null
          chamber: string
          congress: number
          indexable?: boolean
          key: string
          roll: number
          title?: string | null
          updated_at?: string
          voted_on?: string | null
        }
        Update: {
          bill_key?: string | null
          chamber?: string
          congress?: number
          indexable?: boolean
          key?: string
          roll?: number
          title?: string | null
          updated_at?: string
          voted_on?: string | null
        }
        Relationships: []
      }
      vote_members: {
        Row: {
          cid: string
          m: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cid: string
          m: NonNullable<Json>
        }
        Update: {
          cid?: string
          m?: NonNullable<Json>
        }
        Relationships: []
      }
      vote_rows: {
        Row: {
          cid: string
          i: number
          rc: NonNullable<Json>
          roll: number | null
          v: string
        }
        ComputedFields: never
        Insert: {
          cid: string
          i: number
          rc: NonNullable<Json>
          roll?: number | null
          v: string
        }
        Update: {
          cid?: string
          i?: number
          rc?: NonNullable<Json>
          roll?: number | null
          v?: string
        }
        Relationships: []
      }
      zip_districts: {
        Row: {
          districts: number[]
          state: string
          zip: string
        }
        ComputedFields: never
        Insert: {
          districts: number[]
          state: string
          zip: string
        }
        Update: {
          districts?: number[]
          state?: string
          zip?: string
        }
        Relationships: []
      }
    }
    Views: {
      sal_admin_alerts: {
        Row: {
          created_at: string | null
          detail: string | null
          id: string | null
          kind: string | null
          path: string | null
          severity: string | null
          status: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_activation: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_analytics: { Args: { p_days?: number }; Returns: Json }
      admin_audit: {
        Args: {
          p_action?: string
          p_lim?: number
          p_off?: number
          p_q?: string
        }
        Returns: Json
      }
      admin_db_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_follows: {
        Args: { p_lim?: number; p_off?: number; p_only?: string; p_q?: string }
        Returns: Json
      }
      admin_import_spend: { Args: { p_rows: Json }; Returns: number }
      admin_is_test_email: { Args: { p_email: string }; Returns: boolean }
      admin_job_meta: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_marketing: { Args: { p_days?: number }; Returns: Json }
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_run_metrics: { Args: Record<PropertyKey, never>; Returns: number }
      admin_search: { Args: { p_q: string }; Returns: Json }
      admin_user_detail: { Args: { p_id: string }; Returns: Json }
      admin_users: {
        Args: {
          p_include_test?: boolean
          p_lim?: number
          p_off?: number
          p_only?: string
          p_q?: string
        }
        Returns: Json
      }
      build_light: { Args: { kind: string }; Returns: Json }
      cron_daily_metrics: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_light: { Args: { kind: string }; Returns: Json }
      get_light_json: { Args: { kind: string }; Returns: Json }
      is_pro: { Args: { uid: string }; Returns: boolean }
      member_lite: { Args: { d: Json }; Returns: Json }
      my_plan: { Args: Record<PropertyKey, never>; Returns: Json }
      record_attribution: { Args: { p: Json }; Returns: undefined }
      refresh_light_cache: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_seo_flags: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_trade_feed: { Args: { backfill?: boolean }; Returns: number }
      refresh_vote_index: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_vote_rows: { Args: { p_cid: string }; Returns: undefined }
      sal_admin_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      start_trial: { Args: Record<PropertyKey, never>; Returns: Json }
      vote_slice: { Args: { cid: string; roll: number }; Returns: Json }
      vote_slice_full: { Args: { cid: string; roll: number }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
