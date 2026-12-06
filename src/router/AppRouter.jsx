import React from 'react'
import { Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Grid } from 'antd'
import { ChatContainer } from '../components/ChatContainer/ChatContainer'
import { DashboardRealtimeProvider } from '../context/DashboardRealtimeContext'

const DashboardChat = () => {
  const { pathname, search } = useLocation()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  if (!pathname.startsWith('/dashboard')) return null
  // Lia vive dentro de una invitación; un Pop no tiene.
  const params = new URLSearchParams(search)
  if (params.get('pop') || params.get('flash')) return null
  if (isMobile && pathname === '/dashboard/build') return null
  return <ChatContainer />
}

const DashboardLayout = () => (
  <RequireSession>
    <DashboardRealtimeProvider>
      <Outlet />
    </DashboardRealtimeProvider>
  </RequireSession>
)

import { InvitationsPage } from '../pages/Board/InvitationsPage'
import { PageNotFound } from '../pages/Extras/PageNotFound'
import { AdminHOC } from './AdminHOC'
import { RequireSalesOrAdmin } from './RequireSalesOrAdmin'
import { RequireSession } from './RequireSession'
import { AdminPage } from '../pages/Admin/AdminPage'
import { TextureLabPage } from '../pages/Admin/TextureLabPage'
import { FontLabPage } from '../pages/Admin/FontLabPage'
import { GiftBrandLabPage } from '../pages/Admin/GiftBrandLabPage'
import { FeaturesPage } from '../pages/FeatruesPage'
import { LegalPage } from '../pages/Extras/Legal/LegalPage'
import { FuncionesPage } from '../pages/Funciones/FuncionesPage'
import { LinkTree } from '../pages/Extras/LinkTree/LinkTree'
import { Success } from '../pages/Success/Success'
import { DashboardPage } from '../pages/Dashboard/DashboardPage'
import { PhotoWallPage } from '../pages/Dashboard/PhotoWallPage'
import { BuildPage } from '../modules/Invitation/Build/PageSections/BuildPage'
import GuestsPage from '../modules/GuestManagement/GuestsPage'
import GuestsImportPage from '../modules/GuestManagement/GuestsImportPage'
import { SideEvents } from '../modules/SideEvents/SideEvents'
import { SaveTheDatePage } from '../modules/SaveTheDate/SaveTheDatePage'
import { Login } from '../components/Auth/Login'
import { LoginPopsPreview } from '../components/Auth/LoginPopsPreview'
import { ScannerPage } from '../pages/Scanner/ScannerPage'
import Lia from '../pages/Lia/Lia'
import { PreviewMoodPage } from '../pages/PreviewMood/PreviewMoodPage'
import { OnboardingPreviewPage } from '../pages/PreviewMood/OnboardingPreviewPage'
import { CheckoutPage } from '../pages/Checkout/CheckoutPage'
import { PreciosPage } from '../pages/Precios/PreciosPage'
import { RUTA_CATALOGO } from '../pages/Precios/catalogoPrecios'
import { ComprarPage } from '../pages/Precios/ComprarPage'
import { SalesApp } from '../modules/Sales/SalesApp'
import { ProspectosPage } from '../modules/Prospectos/ProspectosPage'



export const AppRouter = () => {


  return (
    <>
    <DashboardChat />
    <Routes>
      <Route path="/" element={<InvitationsPage />} />
      <Route path="/scanner" element={<ScannerPage />} />
      <Route path="/invitations" element={<InvitationsPage />} />

      <Route element={<DashboardLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard/build" element={<BuildPage />} />
        <Route path="/dashboard/guests" element={<GuestsPage />} />
        <Route path="/dashboard/guests/import" element={<GuestsImportPage />} />
        <Route path="/dashboard/side" element={<SideEvents />} />
        <Route path="/dashboard/savethedate" element={<SaveTheDatePage />} />
        <Route path="/dashboard/photowall" element={<PhotoWallPage />} />
        <Route path="/dashboard/success" element={<Success />} />
      </Route>

      <Route path="/features" element={<FeaturesPage />} />
      <Route path="/login" element={<Login />} />
      {/* Editor de Pops sin cuenta (landing → "Make a Pop"): guardar, enviar o
          compartir piden crear cuenta. SideEvents `invitado`. */}
      <Route path="/crear-pop" element={<DashboardRealtimeProvider><SideEvents invitado /></DashboardRealtimeProvider>} />
      <Route path="/linktree" element={<LinkTree />} />
      <Route path="/legal" element={<LegalPage />} />
      {/* Documentación de funciones para clientes (docs/funciones) */}
      <Route path="/funciones" element={<FuncionesPage />} />
      <Route path="/funciones/:tema" element={<FuncionesPage />} />
      <Route path="/luma" element={<Lia />} />
      <Route path="/preview" element={<PreviewMoodPage />} />
      {/* Solo el wizard: lo usa Admin → Onboarding en un iframe de celular */}
      <Route path="/onboarding-preview" element={<OnboardingPreviewPage />} />
      {/* Solo en desarrollo: el login de Pops sin cerrar la sesión abierta. */}
      {import.meta.env.DEV && <Route path="/login-pops-preview" element={<LoginPopsPreview />} />}
      {/* Save the Date gratis, sin cuenta: mismo editor en modo demo */}
      <Route path="/save-the-date" element={<SaveTheDatePage demo />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path={RUTA_CATALOGO} element={<PreciosPage />} />
      <Route path="/comprar/:clave" element={<ComprarPage />} />
      <Route path="/*" element={<PageNotFound />} />

      <Route path="/admin"
        element={
          <AdminHOC>
            <AdminPage />
          </AdminHOC>
        } />

      <Route path="/sales" element={<SalesApp />} />

      <Route path="/tablero"
        element={
          <RequireSalesOrAdmin>
            <ProspectosPage />
          </RequireSalesOrAdmin>
        } />

      <Route path="/admin/texture-lab"
        element={
          <AdminHOC>
            <TextureLabPage />
          </AdminHOC>
        } />

      <Route path="/admin/font-lab"
        element={
          <AdminHOC>
            <FontLabPage />
          </AdminHOC>
        } />

      <Route path="/admin/gift-brand-lab"
        element={
          <AdminHOC>
            <GiftBrandLabPage />
          </AdminHOC>
        } />

    </Routes>
    </>
  )
}
