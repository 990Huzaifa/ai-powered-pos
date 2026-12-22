import { createBrowserRouter, Navigate } from "react-router";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import PosSwitch from "./pages/PosSwitch";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";
import Menu from "./pages/Menu";
import Services from "./pages/Services";
import Appointments from "./pages/Appointments";
import Customers from "./pages/Customers";
import Staff from "./pages/Staff";
import Delivery from "./pages/Delivery";
import Payments from "./pages/Payments";
import Inbox from "./pages/Inbox";
import Restaurants from "./pages/Restaurants";
import Branches from "./pages/Branches";
import BranchForm from "./pages/BranchForm";
import WhatsApp from "./pages/WhatsApp";
import Settings from "./pages/Settings";
import Fbr from "./pages/Fbr";

export const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <Layout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: "pos", element: <PosSwitch /> },
          { path: "orders", element: <Orders /> },
          { path: "orders/:id", element: <OrderDetail /> },
          { path: "menu", element: <Menu /> },
          { path: "services", element: <Services /> },
          { path: "appointments", element: <Appointments /> },
          { path: "customers", element: <Customers /> },
          { path: "staff", element: <Staff /> },
          { path: "delivery", element: <Delivery /> },
          { path: "payments", element: <Payments /> },
          { path: "inbox", element: <Inbox /> },
          { path: "brands", element: <Restaurants /> },
          { path: "restaurants", element: <Navigate to="/brands" replace /> },
          { path: "branches", element: <Branches /> },
          { path: "branches/new", element: <BranchForm /> },
          { path: "branches/:id", element: <BranchForm /> },
          { path: "whatsapp", element: <WhatsApp /> },
          { path: "settings", element: <Settings /> },
          { path: "fbr", element: <Fbr /> },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
