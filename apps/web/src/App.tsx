import { Navigate, createBrowserRouter } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { AssetFormPage } from "./pages/AssetFormPage";
import { AssetsPage } from "./pages/AssetsPage";
import { AssetTreePage } from "./pages/AssetTreePage";
import { CostCenterFormPage } from "./pages/CostCenterFormPage";
import { CostCentersPage } from "./pages/CostCentersPage";
import { DepartmentFormPage } from "./pages/DepartmentFormPage";
import { DepartmentsPage } from "./pages/DepartmentsPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { EmployeeFormPage } from "./pages/EmployeeFormPage";
import { EmployeesPage } from "./pages/EmployeesPage";
import { LayoutFormPage } from "./pages/LayoutFormPage";
import { LayoutsPage } from "./pages/LayoutsPage";
import { LoginPage } from "./pages/LoginPage";
import { OrderFormPage } from "./pages/OrderFormPage";
import { OrdersPage } from "./pages/OrdersPage";
import { SettingFormPage } from "./pages/SettingFormPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SiteFormPage } from "./pages/SiteFormPage";
import { SitesPage } from "./pages/SitesPage";
import { SupplierFormPage } from "./pages/SupplierFormPage";
import { SuppliersPage } from "./pages/SuppliersPage";
import { UserFormPage } from "./pages/UserFormPage";
import { UsersPage } from "./pages/UsersPage";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <Navigate to="/sites" replace /> },
      { path: "/sites", element: <SitesPage /> },
      { path: "/sites/new", element: <SiteFormPage /> },
      { path: "/sites/:key/edit", element: <SiteFormPage /> },
      { path: "/cost-centers", element: <CostCentersPage /> },
      { path: "/cost-centers/new", element: <CostCenterFormPage /> },
      { path: "/cost-centers/:key/edit", element: <CostCenterFormPage /> },
      { path: "/departments", element: <DepartmentsPage /> },
      { path: "/departments/new", element: <DepartmentFormPage /> },
      { path: "/departments/:key/edit", element: <DepartmentFormPage /> },
      { path: "/suppliers", element: <SuppliersPage /> },
      { path: "/suppliers/new", element: <SupplierFormPage /> },
      { path: "/suppliers/:key/edit", element: <SupplierFormPage /> },
      { path: "/assets", element: <AssetsPage /> },
      { path: "/assets/new", element: <AssetFormPage /> },
      { path: "/assets/:key/edit", element: <AssetFormPage /> },
      { path: "/asset-tree", element: <AssetTreePage /> },
      { path: "/documents", element: <DocumentsPage /> },
      { path: "/documents/assets/:key", element: <DocumentsPage /> },
      { path: "/documents/orders/:key", element: <DocumentsPage /> },
      { path: "/orders", element: <OrdersPage /> },
      { path: "/orders/new", element: <OrderFormPage /> },
      { path: "/orders/:key/edit", element: <OrderFormPage /> },
      { path: "/employees", element: <EmployeesPage /> },
      { path: "/employees/new", element: <EmployeeFormPage /> },
      { path: "/employees/:key/edit", element: <EmployeeFormPage /> },
      { path: "/users", element: <UsersPage /> },
      { path: "/users/new", element: <UserFormPage /> },
      { path: "/users/:key/edit", element: <UserFormPage /> },
      { path: "/layouts", element: <LayoutsPage /> },
      { path: "/layouts/new", element: <LayoutFormPage /> },
      { path: "/layouts/system/:key", element: <LayoutFormPage /> },
      { path: "/layouts/:key/edit", element: <LayoutFormPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "/settings/:key/edit", element: <SettingFormPage /> },
    ],
  },
  { path: "*", element: <Navigate to="/sites" replace /> },
]);
