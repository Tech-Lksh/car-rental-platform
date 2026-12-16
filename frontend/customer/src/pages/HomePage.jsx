import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import HeroSection from "../components/HeroSection";
import FeaturedCars from "../components/FeaturedCars";
import OffersSection from "../components/OffersSection";
import RentalModesStrip from "../components/RentalModesStrip";
import Footer from "../components/Footer";
import { fetchHealthStatus } from "../services/apiClient";
import { fetchHomeCatalog } from "../services/catalogService";

function HomePage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [health, setHealth] = useState({
    server: "Checking...",
    database: "Checking...",
  });
  const [catalog, setCatalog] = useState({
    cities: [],
    locations: [],
    categories: [],
    featuredCars: [],
    offers: [],
    config: {
      currencyCode: "INR",
      currencySymbol: "₹",
      rentalModes: [],
      rentalModeHighlights: [],
    },
  });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");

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

    fetchHomeCatalog()
      .then((res) => {
        if (!mounted) return;
        if (res?.data) {
          setCatalog(res.data);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setCatalogError(err.message || "Unable to load catalog.");
      })
      .finally(() => {
        if (mounted) setCatalogLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const targetId = hash.replace("#", "");
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [hash]);

  const handleSearch = (criteria) => {
    const params = new URLSearchParams();
    if (criteria.city && criteria.city !== "All Cities") {
      params.set("city", criteria.city);
    }
    if (criteria.pickupLocation) {
      params.set("pickupLocation", criteria.pickupLocation);
    }
    if (criteria.dropoffLocation) {
      params.set("dropoffLocation", criteria.dropoffLocation);
    }
    if (criteria.pickupDate) {
      params.set("pickupDate", criteria.pickupDate);
    }
    if (criteria.returnDate) {
      params.set("returnDate", criteria.returnDate);
    }
    if (criteria.rentalMode) {
      params.set("rentalMode", criteria.rentalMode);
    }
    navigate(`/search?${params.toString()}`);
  };

  return (
    <>
      <Navbar health={health} />
      <main>
        <HeroSection
          cities={catalog.cities}
          locations={catalog.locations || []}
          rentalModes={catalog.config?.rentalModes || []}
          onSearch={handleSearch}
        />
        <FeaturedCars
          cars={catalog.featuredCars}
          categories={catalog.categories}
          loading={catalogLoading}
          error={catalogError}
        />
        <OffersSection offers={catalog.offers} loading={catalogLoading} />
        <RentalModesStrip
          highlights={catalog.config?.rentalModeHighlights || []}
        />
      </main>
      <Footer health={health} />
    </>
  );
}

export default HomePage;
