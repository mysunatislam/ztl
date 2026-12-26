import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/hind-siliguri/bengali-400.css'
import '@fontsource/hind-siliguri/bengali-600.css'
import './index.css'
import Layout from './Layout.tsx'
import { DemoStart, Features, Landing } from './pages/home.tsx'
import { Appeals, ClockPage, Escalations, Letters, Messages, NewCase, Patient, Queue, SettingsPage } from './pages/work.tsx'
import CasePage from './pages/CasePage.tsx'
import { Admin, AdminAi, AdminRules, AdminUsers, Architecture, Audit, DataPage, Security } from './pages/proof.tsx'
import { Docs, Launch, Pitch, Presentation, PromptPage } from './pages/business.tsx'
import NotFound from './pages/NotFound.tsx'

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}><Routes><Route element={<Layout />}>
  <Route path="/" element={<Landing />} /><Route path="/app" element={<Queue />} /><Route path="/app/new" element={<NewCase />} /><Route path="/app/cases/:id" element={<CasePage />} /><Route path="/app/letters" element={<Letters />} /><Route path="/app/clock" element={<ClockPage />} /><Route path="/app/escalations" element={<Escalations />} /><Route path="/app/messages" element={<Messages />} /><Route path="/app/appeals" element={<Appeals />} /><Route path="/app/settings" element={<SettingsPage />} />
  <Route path="/patient" element={<Patient />} /><Route path="/features" element={<Features />} /><Route path="/demo-user" element={<DemoStart kind="user" />} /><Route path="/demo-admin" element={<DemoStart kind="admin" />} />
  <Route path="/admin" element={<Admin />} /><Route path="/admin/rules" element={<AdminRules />} /><Route path="/admin/ai" element={<AdminAi />} /><Route path="/admin/users" element={<AdminUsers />} />
  <Route path="/data" element={<DataPage />} /><Route path="/security" element={<Security />} /><Route path="/architecture" element={<Architecture />} /><Route path="/presentation" element={<Presentation />} /><Route path="/pitchdeck" element={<Pitch />} /><Route path="/audit" element={<Audit />} /><Route path="/launch" element={<Launch />} /><Route path="/docs" element={<Docs />} /><Route path="/prompt" element={<PromptPage />} /><Route path="*" element={<NotFound />} />
</Route></Routes></BrowserRouter></StrictMode>)
