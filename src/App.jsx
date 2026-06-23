import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Navbar from './components/Navbar';
import Auth from './pages/Auth';
import FamilyProfiles from './pages/FamilyProfiles';
import CampoutPlanner from './pages/CampoutPlanner';
import CampoutDetail from './pages/CampoutDetail';

function ProtectedRoute({ children }) {
  const { currentUser } = useAuth();
  return currentUser ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { currentUser } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      {currentUser && <Navbar />}
      <main className="flex-1">
        <Routes>
          <Route path="/login" element={currentUser ? <Navigate to="/families" replace /> : <Auth />} />
          <Route path="/families" element={<ProtectedRoute><FamilyProfiles /></ProtectedRoute>} />
          <Route path="/campouts" element={<ProtectedRoute><CampoutPlanner /></ProtectedRoute>} />
          <Route path="/campouts/:id" element={<ProtectedRoute><CampoutDetail /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to={currentUser ? '/families' : '/login'} replace />} />
        </Routes>
      </main>
    </div>
  );
}
