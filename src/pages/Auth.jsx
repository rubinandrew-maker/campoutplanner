import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Auth() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [familyName, setFamilyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        if (!familyName.trim()) { setError('Family name is required.'); setLoading(false); return; }
        await register(email, password, familyName.trim());
      } else {
        await login(email, password);
      }
      navigate('/families');
    } catch (err) {
      const msgs = {
        'auth/email-already-in-use': 'That email is already registered. Try logging in.',
        'auth/invalid-email': 'Please enter a valid email address.',
        'auth/wrong-password': 'Incorrect password.',
        'auth/user-not-found': 'No account found with that email.',
        'auth/weak-password': 'Password must be at least 6 characters.',
        'auth/invalid-credential': 'Incorrect email or password.',
      };
      setError(msgs[err.code] || 'Something went wrong. Please try again.');
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-forest-900 flex flex-col items-center justify-center px-4">
      {/* Background trees */}
      <div className="absolute bottom-0 left-0 right-0 h-32 overflow-hidden opacity-20">
        <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-full h-full">
          <path
            d="M0,120 L0,60 L50,60 L75,20 L100,60 L150,60 L180,10 L210,60 L260,60
               L290,30 L320,60 L370,60 L400,5 L430,60 L480,60 L510,25 L540,60 L590,60
               L620,40 L650,60 L700,60 L730,15 L760,60 L810,60 L840,35 L870,60
               L920,60 L950,20 L980,60 L1030,60 L1060,45 L1090,60 L1140,60 L1170,30
               L1200,60 L1200,120 Z"
            fill="#4a7c23"
          />
        </svg>
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="text-6xl mb-3">⛺</div>
          <h1 className="text-4xl font-display font-bold text-cream-100">Camp Crew</h1>
          <p className="text-forest-300 mt-1">Family Camping Trip Planner</p>
        </div>

        {/* Card */}
        <div className="bg-cream-50 rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-display font-bold text-forest-800 mb-6">
            {mode === 'login' ? 'Welcome back!' : 'Create your family profile'}
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="label">Family Name</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. The Johnson Family"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label className="label">Email</label>
              <input
                type="email"
                className="input"
                placeholder="family@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="label">Password</label>
              <input
                type="password"
                className="input"
                placeholder={mode === 'register' ? 'At least 6 characters' : '••••••••'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn-primary w-full py-3 mt-2" disabled={loading}>
              {loading
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Family Account'}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-cream-300 text-center text-sm">
            {mode === 'login' ? (
              <p className="text-forest-700">
                New to Camp Crew?{' '}
                <button
                  onClick={() => { setMode('register'); setError(''); }}
                  className="text-forest-600 font-semibold hover:underline"
                >
                  Register your family
                </button>
              </p>
            ) : (
              <p className="text-forest-700">
                Already have an account?{' '}
                <button
                  onClick={() => { setMode('login'); setError(''); }}
                  className="text-forest-600 font-semibold hover:underline"
                >
                  Sign in
                </button>
              </p>
            )}
          </div>
        </div>

        <p className="text-center text-forest-500 text-xs mt-6">
          🌲 Happy trails and happy meals
        </p>
      </div>
    </div>
  );
}
