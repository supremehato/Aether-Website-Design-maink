import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { Purchase } from "./pages/Purchase";
import { Slots } from "./pages/Slots";
import { Account } from "./pages/Account";
import { AuthCallback } from "./pages/AuthCallback";

export const router = createBrowserRouter([
  {
    path: "/auth/callback",
    Component: AuthCallback,
  },
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: Dashboard },
      { path: "purchase", Component: Purchase },
      { path: "slots", Component: Slots },
      { path: "account", Component: Account },
    ],
  },
]);
