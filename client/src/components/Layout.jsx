import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Layout() {
  const { user, logout, demoMode, toggleDemo } = useAuth();
  const links = user?.role === 'admin'
    ? [['/admin', 'Admin'], ['/admin/crops', 'Crops'], ['/admin/schemes', 'Schemes'], ['/admin/plantings', 'Plantings']]
    : [['/app', 'Home'], ['/app/farm', 'Farm'], ['/app/plan', 'Plan'], ['/app/ask', 'Ask'], ['/app/map', 'Map'], ['/app/schemes', 'Schemes']];
  return <div><nav className='bg-white border-b'><div className='max-w-6xl mx-auto px-4 py-3 flex gap-3 items-center'><Link to='/' className='font-bold text-green-700'>KisanAI</Link>{user && links.map(([to, label]) => <Link key={to} to={to} className='text-sm'>{label}</Link>)}<button onClick={toggleDemo} className='ml-auto text-xs border rounded px-2 py-1'>Demo Mode: {demoMode ? 'ON' : 'OFF'}</button>{user ? <button onClick={logout} className='btn-primary'>Logout</button> : <Link to='/login' className='btn-primary'>Login</Link>}</div></nav><main className='max-w-6xl mx-auto p-4'><Outlet /></main></div>;
}
