import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { WorkspacePayload } from '../types/database'

type AuthState = {
  session: Session | null
  user: User | null
  loading: boolean
  workspaces: WorkspacePayload | null
  refreshWorkspaces: () => Promise<WorkspacePayload | null>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

async function fetchWorkspaces(): Promise<WorkspacePayload | null> {
  const { data, error } = await supabase.rpc('my_workspaces')
  if (error) {
    console.error(error)
    return null
  }
  return data as WorkspacePayload
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [workspaces, setWorkspaces] = useState<WorkspacePayload | null>(null)

  const refreshWorkspaces = useCallback(async () => {
    const ws = await fetchWorkspaces()
    setWorkspaces(ws)
    return ws
  }, [])

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session)
      setLoading(false)
      if (data.session) void refreshWorkspaces()
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (next) void refreshWorkspaces()
      else setWorkspaces(null)
    })
    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [refreshWorkspaces])

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null }
  }

  const signUp = async (email: string, password: string, displayName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName, locale: 'sv-SE' } },
    })
    return { error: error?.message ?? null }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setWorkspaces(null)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        workspaces,
        refreshWorkspaces,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth måste användas inom AuthProvider')
  return ctx
}
