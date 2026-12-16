import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedVendorRoute from "./components/ProtectedVendorRoute";
import { AuthProvider } from "./context/AuthContext";
import VendorAnalyticsPage from "./pages/VendorAnalyticsPage";
import VendorAvailabilityPage from "./pages/VendorAvailabilityPage";
import VendorBookingsPage from "./pages/VendorBookingsPage";
import VendorBranchesPage from "./pages/VendorBranchesPage";
import VendorCarDocumentsPage from "./pages/VendorCarDocumentsPage";
import VendorCarPhotosPage from "./pages/VendorCarPhotosPage";
import VendorCarsPage from "./pages/VendorCarsPage";
import VendorDashboardPage from "./pages/VendorDashboardPage";
import VendorDriversPage from "./pages/VendorDriversPage";
import VendorEarningsPage from "./pages/VendorEarningsPage";
import VendorKycPage from "./pages/VendorKycPage";
import VendorLoginPage from "./pages/VendorLoginPage";
import VendorMaintenancePage from "./pages/VendorMaintenancePage";
import VendorOtpPage from "./pages/VendorOtpPage";
import VendorPayoutsPage from "./pages/VendorPayoutsPage";
import VendorPickupPage from "./pages/VendorPickupPage";
import VendorPricingPage from "./pages/VendorPricingPage";
import VendorProfilePage from "./pages/VendorProfilePage";
import VendorRegisterPage from "./pages/VendorRegisterPage";
import VendorSupportPage from "./pages/VendorSupportPage";
import { fetchHealthStatus } from "./services/apiClient";

function App() {
  const [health, setHealth] = useState({
    server: "Checking...",
    database: "Checking...",
  });

  useEffect(() => {
    let mounted = true;
    fetchHealthStatus()
      .then((res) => {
        if (!mounted) return;
        const data = res?.data || {};
        setHealth({
          server: data.server || "running",
          database: data.database || "connected",
        });
      })
      .catch(() => {
        if (!mounted) return;
        setHealth({ server: "Disconnected", database: "Unavailable" });
      });

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedVendorRoute>
                <VendorDashboardPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedVendorRoute>
                <VendorDashboardPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/cars"
            element={
              <ProtectedVendorRoute>
                <VendorCarsPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/documents"
            element={
              <ProtectedVendorRoute>
                <VendorCarDocumentsPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/cars/:vehicleId/documents"
            element={
              <ProtectedVendorRoute>
                <VendorCarDocumentsPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/photos"
            element={
              <ProtectedVendorRoute>
                <VendorCarPhotosPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/cars/:vehicleId/photos"
            element={
              <ProtectedVendorRoute>
                <VendorCarPhotosPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/availability"
            element={
              <ProtectedVendorRoute>
                <VendorAvailabilityPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/cars/:vehicleId/availability"
            element={
              <ProtectedVendorRoute>
                <VendorAvailabilityPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/maintenance"
            element={
              <ProtectedVendorRoute>
                <VendorMaintenancePage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/cars/:vehicleId/maintenance"
            element={
              <ProtectedVendorRoute>
                <VendorMaintenancePage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/pricing"
            element={
              <ProtectedVendorRoute>
                <VendorPricingPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/cars/:vehicleId/pricing"
            element={
              <ProtectedVendorRoute>
                <VendorPricingPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/drivers"
            element={
              <ProtectedVendorRoute>
                <VendorDriversPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/bookings"
            element={
              <ProtectedVendorRoute>
                <VendorBookingsPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/pickups"
            element={
              <ProtectedVendorRoute>
                <VendorPickupPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/earnings"
            element={
              <ProtectedVendorRoute>
                <VendorEarningsPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/payouts"
            element={
              <ProtectedVendorRoute>
                <VendorPayoutsPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedVendorRoute>
                <VendorAnalyticsPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/branches"
            element={
              <ProtectedVendorRoute>
                <VendorBranchesPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/support"
            element={
              <ProtectedVendorRoute>
                <VendorSupportPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/kyc"
            element={
              <ProtectedVendorRoute>
                <VendorKycPage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedVendorRoute>
                <VendorProfilePage health={health} />
              </ProtectedVendorRoute>
            }
          />
          <Route path="/register" element={<VendorRegisterPage health={health} />} />
          <Route path="/login" element={<VendorLoginPage health={health} />} />
          <Route path="/verify-otp" element={<VendorOtpPage health={health} />} />
          <Route path="*" element={<Navigate to="/register" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
