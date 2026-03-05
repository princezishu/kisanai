import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export function Landing() { return <div className='grid md:grid-cols-2 gap-4'><div className='card'><h1 className='text-3xl font-bold'>KisanAI</h1><p className='mt-2'>AI-like crop planning, alerts, map and schemes built for offline-ready demo.</p><div className='mt-4 flex gap-2'><Link className='btn-primary' to='/register'>Get Started</Link><Link className='btn border' to='/login'>Login</Link></div></div><div className='card'><p>Demo users:</p><p>admin@kisanai.local / Admin@123</p><p>farmer@kisanai.local / Farmer@123</p></div></div>; }

export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const [identity, setIdentity] = useState('farmer@kisanai.local'); const [password, setPassword] = useState('Farmer@123'); const [error, setError] = useState('');
  const onSubmit = async (e) => { e.preventDefault(); try { await login(identity, password); nav('/app'); } catch { setError('Invalid credentials'); } };
  return <form className='card max-w-md mx-auto space-y-3' onSubmit={onSubmit}><h2 className='text-xl font-semibold'>Login</h2><input className='input' value={identity} onChange={(e) => setIdentity(e.target.value)} placeholder='email or phone'/><input className='input' type='password' value={password} onChange={(e) => setPassword(e.target.value)} placeholder='password'/>{error && <p className='text-red-600 text-sm'>{error}</p>}<button className='btn-primary w-full'>Login</button></form>;
}

export function Register() {
  const nav = useNavigate(); const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const submit = async (e) => { e.preventDefault(); await api.post('/auth/register', form); nav('/login'); };
  return <form className='card max-w-md mx-auto space-y-3' onSubmit={submit}><h2 className='text-xl font-semibold'>Register Farmer</h2>{['name','email','phone','password'].map((f)=><input key={f} className='input' type={f==='password'?'password':'text'} placeholder={f} value={form[f]} onChange={(e)=>setForm({...form,[f]:e.target.value})}/>) }<button className='btn-primary w-full'>Create Account</button></form>;
}
