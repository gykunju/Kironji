/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext({})
const PROFILE_CACHE_KEY = 'kironji_cached_profile_v1'
const USER_CACHE_KEY = 'kironji_cached_user_v1'

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    const safetyTimer = setTimeout(() => {
      if (mounted) setLoading(false)
    }, 1500)

    const hydrateProfile = (userId) => {
      try {
        const cached = localStorage.getItem(`${PROFILE_CACHE_KEY}_${userId}`)
        if (cached && mounted) {
          setProfile(JSON.parse(cached))
        }
      } catch {
        // ignore
      }
      fetchProfile(userId, mounted)
    }

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!mounted) return
        if (session?.user) {
          setUser(session.user)
          localStorage.setItem(USER_CACHE_KEY, JSON.stringify(session.user))
          hydrateProfile(session.user.id)
        } else if (!navigator.onLine) {
          // Offline fallback: keep cached user session instead of signing out
          const cachedUser = localStorage.getItem(USER_CACHE_KEY)
          if (cachedUser) {
            const parsed = JSON.parse(cachedUser)
            setUser(parsed)
            hydrateProfile(parsed.id)
          } else {
            setUser(null)
          }
        } else {
          setUser(null)
        }
        // Unblock UI immediately once local session is read
        setLoading(false)
      })
      .catch(() => {
        if (!mounted) return
        try {
          const cachedUser = localStorage.getItem(USER_CACHE_KEY)
          if (cachedUser) {
            const parsed = JSON.parse(cachedUser)
            setUser(parsed)
            hydrateProfile(parsed.id)
          }
        } catch {
          // ignore
        }
        setLoading(false)
      })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem(USER_CACHE_KEY)
        setUser(null)
        setProfile(null)
        setLoading(false)
        return
      }
      if (session?.user) {
        setUser(session.user)
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify(session.user))
        hydrateProfile(session.user.id)
      } else if (navigator.onLine) {
        setUser(null)
        setProfile(null)
      }
      setLoading(false)
    })

    return () => {
      mounted = false
      clearTimeout(safetyTimer)
      subscription.unsubscribe()
    }
  }, [])

  const fetchProfile = async (userId, isMounted = true) => {
    try {
      const { data, error } = await Promise.race([
        supabase.from('profiles').select('*').eq('id', userId).single(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500)),
      ])

      if (error) throw error
      if (isMounted && data) {
        setProfile(data)
        localStorage.setItem(`${PROFILE_CACHE_KEY}_${userId}`, JSON.stringify(data))
      }
    } catch {
      // Cached profile or user metadata fallback keeps UI instant
    }
  }

  const signUp = async (email, password, username, fullName) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
            full_name: fullName,
          }
        }
      })
      if (error) throw error
      return { data, error: null }
    } catch (error) {
      return { data: null, error }
    }
  }

  const signIn = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw error
      return { data, error: null }
    } catch (error) {
      return { data: null, error }
    }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (!error) {
      setUser(null)
      setProfile(null)
    }
    return { error }
  }

  const value = {
    user,
    profile,
    loading,
    signUp,
    signIn,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
