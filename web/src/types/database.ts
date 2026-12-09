export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type AgencyRole = 'owner' | 'booker'
export type ArtistRole = 'management' | 'member'

export type Database = {
  public: {
    Tables: {
      agencies: {
        Row: {
          id: string
          name: string
          locale: string
          timezone: string
          status: string
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['agencies']['Row']> & { name: string }
        Update: Partial<Database['public']['Tables']['agencies']['Row']>
      }
      profiles: {
        Row: {
          id: string
          display_name: string
          locale: string
          created_at: string
          updated_at: string
        }
        Insert: { id: string; display_name: string; locale?: string }
        Update: Partial<Database['public']['Tables']['profiles']['Row']>
      }
      agency_memberships: {
        Row: {
          id: string
          agency_id: string
          user_id: string
          role: AgencyRole
          status: string
          created_at: string
          updated_at: string
        }
        Insert: {
          agency_id: string
          user_id: string
          role: AgencyRole
          status?: string
        }
        Update: Partial<Database['public']['Tables']['agency_memberships']['Row']>
      }
      artists: {
        Row: {
          id: string
          agency_id: string
          stage_name: string
          home_city: string | null
          timezone: string
          status: string
          created_at: string
          updated_at: string
          created_by: string | null
        }
        Insert: {
          agency_id: string
          stage_name: string
          home_city?: string | null
          timezone?: string
          status?: string
          created_by?: string | null
        }
        Update: Partial<Database['public']['Tables']['artists']['Row']>
      }
      artist_memberships: {
        Row: {
          id: string
          agency_id: string
          artist_id: string
          user_id: string
          role: ArtistRole
          capabilities: Json
          status: string
          created_at: string
          updated_at: string
        }
        Insert: {
          agency_id: string
          artist_id: string
          user_id: string
          role: ArtistRole
          capabilities?: Json
          status?: string
        }
        Update: Partial<Database['public']['Tables']['artist_memberships']['Row']>
      }
      invitations: {
        Row: {
          id: string
          agency_id: string
          artist_id: string | null
          scope: string
          role: string
          recipient_email: string
          token_hash: string
          capabilities: Json
          expires_at: string
          accepted_at: string | null
          revoked_at: string | null
          created_by: string
          created_at: string
        }
        Insert: Record<string, unknown>
        Update: Partial<Database['public']['Tables']['invitations']['Row']>
      }
      gigs: {
        Row: {
          id: string
          agency_id: string
          artist_id: string
          title: string
          venue_name: string | null
          venue_address: string | null
          city: string | null
          starts_at: string
          ends_at: string | null
          timezone: string
          lifecycle: string
          version: number
          created_at: string
          updated_at: string
          created_by: string | null
        }
        Insert: Record<string, unknown>
        Update: Partial<Database['public']['Tables']['gigs']['Row']>
      }
      gig_internal: {
        Row: {
          gig_id: string
          agency_id: string
          internal_notes: string | null
          production_risks: string | null
          assigned_staff: string | null
          created_at: string
          updated_at: string
        }
        Insert: Record<string, unknown>
        Update: Partial<Database['public']['Tables']['gig_internal']['Row']>
      }
      gig_commercial: {
        Row: {
          gig_id: string
          agency_id: string
          fee_minor: number | null
          currency: string
          commission_bps: number | null
          settlement_notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: Record<string, unknown>
        Update: Partial<Database['public']['Tables']['gig_commercial']['Row']>
      }
      portal_gig_publications: {
        Row: {
          id: string
          agency_id: string
          artist_id: string
          gig_id: string
          audience: string
          snapshot: Json
          revision: number
          state: string
          published_by: string | null
          published_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: Record<string, unknown>
        Update: Partial<Database['public']['Tables']['portal_gig_publications']['Row']>
      }
      documents: {
        Row: {
          id: string
          agency_id: string
          artist_id: string | null
          gig_id: string | null
          object_key: string
          classification: string
          document_type: string
          mime_type: string | null
          byte_size: number | null
          checksum: string | null
          revision: number
          scan_state: string
          created_by: string | null
          created_at: string
        }
        Insert: Record<string, unknown>
        Update: Partial<Database['public']['Tables']['documents']['Row']>
      }
      document_publications: {
        Row: {
          id: string
          document_id: string
          agency_id: string
          artist_id: string
          audience: string
          status: string
          revision: number
          created_at: string
        }
        Insert: Record<string, unknown>
        Update: Partial<Database['public']['Tables']['document_publications']['Row']>
      }
      audit_events: {
        Row: {
          id: string
          agency_id: string | null
          artist_id: string | null
          actor_user_id: string | null
          action: string
          target_type: string | null
          target_id: string | null
          request_id: string | null
          outcome: string
          metadata: Json
          occurred_at: string
        }
        Insert: Record<string, unknown>
        Update: Partial<Database['public']['Tables']['audit_events']['Row']>
      }
    }
    Functions: {
      create_artist: {
        Args: { p_agency_id: string; p_stage_name: string; p_home_city?: string }
        Returns: Database['public']['Tables']['artists']['Row']
      }
      create_invitation: {
        Args: {
          p_agency_id: string
          p_scope: string
          p_role: string
          p_recipient_email: string
          p_artist_id?: string
          p_capabilities?: Json
          p_expires_hours?: number
        }
        Returns: { invitation_id: string; raw_token: string; expires_at: string }[]
      }
      accept_invitation: {
        Args: { p_token: string }
        Returns: Json
      }
      create_sample_gig: {
        Args: {
          p_agency_id: string
          p_artist_id: string
          p_title: string
          p_venue_name: string
          p_venue_address: string
          p_city: string
          p_starts_at: string
          p_internal_notes: string
          p_fee_minor: number
        }
        Returns: Database['public']['Tables']['gigs']['Row']
      }
      publish_gig_sheet: {
        Args: { p_gig_id: string; p_audience: string; p_expected_version?: number }
        Returns: Database['public']['Tables']['portal_gig_publications']['Row']
      }
      my_workspaces: {
        Args: Record<string, never>
        Returns: Json
      }
    }
  }
}

export type WorkspacePayload = {
  agencies: Array<{ agency_id: string; agency_name: string; role: AgencyRole }>
  artists: Array<{
    agency_id: string
    artist_id: string
    stage_name: string
    role: ArtistRole
    capabilities: Record<string, boolean>
  }>
}

export type GigSheetSnapshot = {
  title: string
  venue_name?: string
  venue_address?: string
  city?: string
  starts_at?: string
  ends_at?: string
  timezone?: string
  lifecycle?: string
  load_in?: string
  soundcheck?: string
  set_time?: string
  contacts?: Array<{ role: string; name: string; phone?: string }>
}
