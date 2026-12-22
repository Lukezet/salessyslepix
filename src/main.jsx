import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import App from "./App";
const Home = lazy(() => import("./pages/Home"));
const CategoryPage = lazy(() => import("./pages/CategoryPage"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const CartPage = lazy(() => import("./pages/CartPage"));
const Checkout = lazy(() => import("./pages/Checkout"));
const AdminPage = lazy(() => import("./pages/Admin/AdminPage"));
const OrdersDashboard = lazy(() => import("./pages/Admin/OrderDashboard"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const CollectionsLayout = lazy(() => import("./pages/Collections/CollectionsLayout"));
const CollectionsHome = lazy(() => import("./pages/Collections/Home"));
const CollectionsDue = lazy(() => import("./pages/Collections/Due"));
const CollectionsCustomers = lazy(() => import("./pages/Collections/Customers"));
const CollectionsNotices = lazy(() => import("./pages/Collections/Notices"));
const CollectionsLoans = lazy(() => import("./pages/Collections/Loans"));
const CollectionsLoanForm = lazy(() => import("./pages/Collections/LoanForm"));
const CollectionsLoanDetail = lazy(() => import("./pages/Collections/LoanDetail"));
const GastronomyLayout = lazy(() => import("./pages/Gastronomy/GastronomyLayout"));
const GastronomyCounter = lazy(() => import("./pages/Gastronomy/Counter"));
const GastronomyTables = lazy(() => import("./pages/Gastronomy/Tables"));
const GastronomyKitchen = lazy(() => import("./pages/Gastronomy/Kitchen"));
const GastronomyCash = lazy(() => import("./pages/Gastronomy/Cash"));
const GastronomyReports = lazy(() => import("./pages/Gastronomy/Reports"));

import RequireAuth from "./components/auth/RequireAuth";
import RequireRole from "./components/auth/RequireRole";
import { COMPANY_ROLES } from "./services/permissions";

ReactDOM.createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Suspense fallback={<main className="grid min-h-dvh place-items-center bg-white text-neutral-700" aria-busy="true">Cargando…</main>}>
      <Routes>
      <Route path="/restablecer-contrasena" element={<ResetPasswordPage />} />
      <Route path="/" element={<App />}>
        <Route index element={<Home />} />
        <Route path="category/:id" element={<CategoryPage />} />
        <Route path="product/:id" element={<ProductDetail />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="/search" element={<SearchPage />} />
        {/* Protegidas: Admin + Employee */}
        <Route
          path="admin"
          element={
            <RequireAuth>
              <RequireRole allowed={["PlatformAdmin"]}>
                <AdminPage />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="ordersDashboard"
          element={
            <RequireAuth>
              <RequireRole allowed={COMPANY_ROLES}>
                <OrdersDashboard />
              </RequireRole>
            </RequireAuth>
          }
        />
      </Route>
      <Route path=":clientSlug" element={<App />}>
        <Route index element={<Home />} />
        <Route path="home" element={<Home />} />
        <Route path="category/:id" element={<CategoryPage />} />
        <Route path="product/:id" element={<ProductDetail />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route
          path="admin"
          element={
            <RequireAuth>
              <RequireRole allowed={COMPANY_ROLES}>
                <AdminPage />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="ordersDashboard"
          element={
            <RequireAuth>
              <RequireRole allowed={COMPANY_ROLES}>
                <OrdersDashboard />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="cobranzas"
          element={
            <RequireAuth>
              <RequireRole allowed={COMPANY_ROLES}>
                <CollectionsLayout />
              </RequireRole>
            </RequireAuth>
          }
        >
          <Route index element={<CollectionsHome />} />
          <Route path="cobrar" element={<CollectionsDue />} />
          <Route path="clientes" element={<CollectionsCustomers />} />
          <Route path="prestamos" element={<CollectionsLoans />} />
          <Route path="avisos" element={<CollectionsNotices />} />
          <Route path="prestamos/nuevo" element={<CollectionsLoanForm />} />
          <Route path="prestamos/:id" element={<CollectionsLoanDetail />} />
          <Route path="prestamos/:id/editar" element={<CollectionsLoanForm />} />
          <Route path="prestamos/:id/duplicar" element={<CollectionsLoanForm />} />
        </Route>
        <Route
          path="gastronomia"
          element={
            <RequireAuth>
              <RequireRole allowed={COMPANY_ROLES}>
                <GastronomyLayout />
              </RequireRole>
            </RequireAuth>
          }
        >
          <Route index element={<GastronomyCounter />} />
          <Route path="mesas" element={<GastronomyTables />} />
          <Route path="cocina" element={<GastronomyKitchen />} />
          <Route path="caja" element={<GastronomyCash />} />
          <Route path="reportes" element={<GastronomyReports />} />
        </Route>
      </Route>
      </Routes>
    </Suspense>
  </BrowserRouter>,
);
