import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { useAuth } from './contexts/AuthContext';
import { Landing, Login, Register } from './pages/PublicPages';
import { AskPage, FarmerHome, FarmProfile, MapPage, PlanPage, PlantingDashboard, SchemesPage } from './pages/FarmerPages';
import { AdminCrops, AdminOverview, AdminPlantings, AdminSchemes } from './pages/AdminPages';

function Guard({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to='/login' replace />;
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/app'} replace />;
  return children;
}

export default function App() {
  return <Routes><Route path='/' element={<Layout />}> 
    <Route index element={<Landing />} />
    <Route path='login' element={<Login />} />
    <Route path='register' element={<Register />} />
    <Route path='app' element={<Guard role='farmer'><FarmerHome /></Guard>} />
    <Route path='app/farm' element={<Guard role='farmer'><FarmProfile /></Guard>} />
    <Route path='app/plan' element={<Guard role='farmer'><PlanPage /></Guard>} />
    <Route path='app/plantings/:id' element={<Guard role='farmer'><PlantingDashboard /></Guard>} />
    <Route path='app/ask' element={<Guard role='farmer'><AskPage /></Guard>} />
    <Route path='app/map' element={<Guard role='farmer'><MapPage /></Guard>} />
    <Route path='app/schemes' element={<Guard role='farmer'><SchemesPage /></Guard>} />
    <Route path='admin' element={<Guard role='admin'><AdminOverview /></Guard>} />
    <Route path='admin/crops' element={<Guard role='admin'><AdminCrops /></Guard>} />
    <Route path='admin/schemes' element={<Guard role='admin'><AdminSchemes /></Guard>} />
    <Route path='admin/plantings' element={<Guard role='admin'><AdminPlantings /></Guard>} />
  </Route></Routes>;
}
