import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Navbar() {
  const { familyData, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <header className="bg-forest-800 text-cream-100 shadow-lg">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo / Title */}
        <div className="flex items-center gap-3">
          <span className="text-2xl">⛺</span>
          <div>
            <h1 className="text-lg font-display font-bold leading-tight tracking-wide">Camp Crew</h1>
            <p className="text-xs text-forest-300 leading-tight">Family Trip Planner</p>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex items-center gap-1">
          <NavLink
            to="/families"
            className={({ isActive }) =>
              `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-forest-600 text-white'
                  : 'text-forest-200 hover:bg-forest-700 hover:text-white'
              }`
            }
          >
            👨‍👩‍👧 Families
          </NavLink>
          <NavLink
            to="/campouts"
            className={({ isActive }) =>
              `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-forest-600 text-white'
                  : 'text-forest-200 hover:bg-forest-700 hover:text-white'
              }`
            }
          >
            🏕️ Campouts
          </NavLink>
        </nav>

        {/* User */}
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-cream-200">{familyData?.name || 'My Family'}</p>
            <p className="text-xs text-forest-300">{familyData?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="text-forest-300 hover:text-white text-sm px-3 py-1.5 rounded-lg
                       border border-forest-600 hover:border-forest-400 transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Pine tree silhouette decoration */}
      <div className="h-4 bg-forest-900 overflow-hidden">
        <svg viewBox="0 0 1200 20" preserveAspectRatio="none" className="w-full h-full opacity-60">
          <path
            d="M0,20 L0,10 L20,10 L30,0 L40,10 L60,10 L75,0 L90,10 L110,10 L125,0 L140,10
               L160,10 L175,0 L190,10 L220,10 L240,0 L260,10 L290,10 L310,0 L330,10 L360,10
               L380,0 L400,10 L430,10 L450,0 L470,10 L500,10 L520,0 L540,10 L570,10 L590,0
               L610,10 L640,10 L660,0 L680,10 L710,10 L730,0 L750,10 L780,10 L800,0 L820,10
               L850,10 L870,0 L890,10 L920,10 L940,0 L960,10 L990,10 L1010,0 L1030,10
               L1060,10 L1080,0 L1100,10 L1130,10 L1150,0 L1170,10 L1200,10 L1200,20 Z"
            fill="#2d5016"
          />
        </svg>
      </div>
    </header>
  );
}
