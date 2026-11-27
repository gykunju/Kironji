import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { IoMail, IoLockClosed, IoPerson, IoEye, IoEyeOff, IoHeart } from 'react-icons/io5'

function SignUp() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      setLoading(false)
      return
    }

    const { error } = await signUp(email, password, username, fullName)

    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      navigate('/signin')
    }
  }

  return (
    <div className="min-h-screen bg-mesh flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#D98A6C] flex items-center justify-center shadow-lg shadow-black/30">
            <IoHeart size={28} className="text-white" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">Create Account</h1>
          <p className="text-[#A69B8D] text-sm">Join Kironji to start your shared space</p>
        </div>

        <div className="glass-card rounded-3xl p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-[#D98A6C]/10 border border-rose-500/40 text-[#D98A6C] px-4 py-3 rounded-xl text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-[#D3C9BC] text-xs font-semibold mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <IoPerson className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A69B8D]" size={18} />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:border-[#D98A6C] focus:outline-none transition-all"
                  placeholder="Enter your full name"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[#D3C9BC] text-xs font-semibold mb-1.5">
                Username
              </label>
              <div className="relative">
                <IoPerson className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A69B8D]" size={18} />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:border-[#D98A6C] focus:outline-none transition-all"
                  placeholder="Choose a username"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[#D3C9BC] text-xs font-semibold mb-1.5">
                Email
              </label>
              <div className="relative">
                <IoMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A69B8D]" size={18} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:border-[#D98A6C] focus:outline-none transition-all"
                  placeholder="Enter your email"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[#D3C9BC] text-xs font-semibold mb-1.5">
                Password
              </label>
              <div className="relative">
                <IoLockClosed className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A69B8D]" size={18} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-12 py-3 text-sm text-white placeholder-slate-500 focus:border-[#D98A6C] focus:outline-none transition-all"
                  placeholder="Create a password (min 6 characters)"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A69B8D] hover:text-[#D98A6C] transition-colors"
                >
                  {showPassword ? <IoEyeOff size={18} /> : <IoEye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#D98A6C] hover:bg-[#E2997D] text-white font-bold py-3 rounded-xl hover:shadow-lg hover:shadow-black/30 transition-all disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Sign Up'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-[#A69B8D] text-xs">
              Already have an account?{' '}
              <Link to="/signin" className="text-[#D98A6C] hover:text-[#E8D5B7] font-semibold">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SignUp
