import { Link } from "react-router-dom";
import { CarFront } from "lucide-react";

function Footer({ health }) {
  return (
    <footer className="mt-auto bg-slate-900 py-8 text-slate-300">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-5">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2.5 text-lg font-semibold text-white">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-white">
              <CarFront size={18} />
            </span>
            <span>
              Drive<strong className="font-bold text-blue-400">India</strong>
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Multi-Vendor Car Rental Marketplace · Self Drive &amp; With Driver ·
            City &amp; Outstation · Currency: INR (₹)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
          <Link to="/support" className="font-semibold text-slate-200 hover:text-white">
            Help &amp; Support
          </Link>
          {health && (
            <>
              <span>
                Backend: <strong className="text-white">{health.server}</strong>
              </span>
              <span>
                Database: <strong className="text-white">{health.database}</strong>
              </span>
            </>
          )}
          <span>Customer App v1.0</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
