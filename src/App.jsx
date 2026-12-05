import { remainingNativeSplash } from './components/SessionGate'
import { nativeAndroid } from './lib/nativeSession'
import { useState, useEffect, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { useMode } from './context/ModeContext'
import MainLayout from './layouts/MainLayout'
import Header from './components/Header'
import SplashScreen from './components/SplashScreen'
import Auth from './pages/Auth'
import Register from './pages/Register'
import CrearPassword from './pages/CrearPassword'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Inicio from './pages/Inicio'
import './components/pipo-chat.css'
import './components/pipo-smart.css'
import './components/glacio-brand.css'
import {RadarPage} from './components/PipoProactive'



import ModoLite from './pages/ModoLite'

const PipoPanel = lazy(() => import('./components/PipoPanel'))
const MiDinero = lazy(() => import('./pages/MiDinero'))
const Recordatorios = lazy(() => import('./pages/Recordatorios'))
const Historial = lazy(() => import('./pages/Historial'))
const Ajustes = lazy(() => import('./pages/Ajustes'))
const Cuentas = lazy(() => import('./pages/Cuentas'))
const Categorias = lazy(() => import('./pages/Categorias'))
const Presupuestos = lazy(() => import('./pages/Presupuestos'))
const ResumenSemanal = lazy(() => import('./pages/ResumenSemanal'))
const BalanceMensual = lazy(() => import('./pages/BalanceMensual'))
const MetasAhorro = lazy(() => import('./pages/MetasAhorro'))
const ExportarExcel = lazy(() => import('./pages/ExportarExcel'))
function RouteLoading(){return <div role="status" aria-live="polite" className="min-h-48 grid place-items-center"><div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400"><span aria-hidden="true" className="size-5 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin"/>Cargando…</div></div>}
function LoadingScreen(){return <div className="min-h-screen grid place-items-center bg-gray-50 dark:bg-gray-950"><span className="size-8 rounded-full border-[3px] border-brand-200 border-t-brand-600 animate-spin"/></div>}
function ProtectedRoute({children}){const {user,loading}=useAuth();if(loading)return <LoadingScreen/>;if(!user)return <Navigate to="/login" replace/>;return children}
function AuthenticatedRoute({children}){const {user,loading}=useAuth();if(loading)return <LoadingScreen/>;if(!user)return <Navigate to="/login" replace/>;return children}
function AppShell(){const {mode}=useMode();const {pathname}=useLocation();if(mode==='lite'){return <ModoLite/>}return <MainLayout><Suspense fallback={<RouteLoading/>}><Routes><Route path="/" element={<Inicio/>}/><Route path="/radar-financiero" element={<RadarPage/>}/><Route path="/pipo" element={<PipoPanel/>}/><Route path="/mi-dinero" element={<MiDinero/>}/><Route path="/cuentas" element={<Cuentas/>}/><Route path="/categorias" element={<Categorias/>}/><Route path="/recordatorios" element={<Recordatorios/>}/><Route path="/presupuestos" element={<Presupuestos/>}/><Route path="/historial" element={<Historial/>}/><Route path="/resumen-semanal" element={<ResumenSemanal/>}/><Route path="/balance-mensual" element={<BalanceMensual/>}/><Route path="/metas-ahorro" element={<MetasAhorro/>}/><Route path="/exportar" element={<ExportarExcel/>}/><Route path="/ajustes" element={<Ajustes/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></Suspense></MainLayout>}
export default function App(){const {user,loading:authLoading,recoveryRequired}=useAuth();const {pathname}=useLocation();const [minTimeElapsed, setMinTimeElapsed] = useState(() => nativeAndroid && remainingNativeSplash() === 0);useEffect(()=>{const timer=setTimeout(() => setMinTimeElapsed(true), nativeAndroid ? remainingNativeSplash() : 2400);return ()=>clearTimeout(timer)},[]);if(!minTimeElapsed||authLoading)return <SplashScreen/>;if(recoveryRequired&&pathname!=='/reset-password')return <Navigate to="/reset-password" replace/>;return <Routes><Route path="/login" element={<Auth/>}/><Route path="/register" element={<Register/>}/><Route path="/crear-password" element={<AuthenticatedRoute><CrearPassword/></AuthenticatedRoute>}/><Route path="/forgot-password" element={<ForgotPassword/>}/><Route path="/reset-password" element={<ResetPassword/>}/><Route path="/*" element={<ProtectedRoute><AppShell key={user?.id||'guest'}/></ProtectedRoute>}/></Routes>}
