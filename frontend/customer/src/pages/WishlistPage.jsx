import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CarCard from "../components/CarCard";
import CarDetailModal from "../components/CarDetailModal";
import { useAuth } from "../context/useAuth";
import { useWishlist } from "../context/useWishlist";
import { fetchWishlist } from "../services/wishlistService";

function WishlistPage() {
  const { token } = useAuth();
  const { wishlistIds } = useWishlist();

  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCar, setSelectedCar] = useState(null);

  useEffect(() => {
    let mounted = true;
    fetchWishlist(token)
      .then((res) => {
        if (mounted) setCars(res?.data || []);
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load favourite cars.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token]);

  const visibleCars = cars.filter((car) => wishlistIds.includes(car.id));

  return (
    <>
      <Navbar />

      <main className="flex-1 bg-slate-50 py-10">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Favourite Cars (Wishlist)
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Cars you saved for quick booking later.
              </p>
            </div>

            <Link
              to="/cars"
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Explore More Cars
            </Link>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                />
              ))}
            </div>
          ) : visibleCars.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <Heart size={36} className="mx-auto mb-3 text-slate-300" />
              <h2 className="text-lg font-bold text-slate-900">
                Your wishlist is empty
              </h2>
              <p className="mt-1 mb-5 text-sm text-slate-500">
                Tap the heart icon on any car to save it to your favourites.
              </p>
              <Link
                to="/cars"
                className="inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Browse Available Cars
              </Link>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {visibleCars.map((car) => (
                <CarCard key={car.id} car={car} onSelect={setSelectedCar} />
              ))}
            </div>
          )}
        </div>
      </main>

      <CarDetailModal car={selectedCar} onClose={() => setSelectedCar(null)} />
      <Footer />
    </>
  );
}

export default WishlistPage;
