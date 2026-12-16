import { Link } from "react-router-dom";
import { ArrowLeft, CarFront, CheckCircle2, ShieldCheck } from "lucide-react";

function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-8 lg:col-span-5">
          <div>
            <Link
              to="/"
              className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-600"
            >
              <ArrowLeft size={16} />
              <span>Back to Home</span>
            </Link>

            <div className="mb-6 flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-slate-900">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white shadow-sm">
                <CarFront size={22} />
              </span>
              <span>
                Drive<strong className="font-bold text-blue-600">India</strong>
              </span>
            </div>

            <h1 className="mb-3 text-3xl font-extrabold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="text-sm leading-relaxed text-slate-500">{subtitle}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-bold tracking-wider text-blue-600 uppercase">
              <ShieldCheck size={16} />
              <span>Customer Account Benefits</span>
            </div>
            <ul className="flex flex-col gap-2.5 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>Quick driving licence KYC for Self Drive bookings</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>Live booking tracking, OTP handover &amp; invoices</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>Automated deposit refunds &amp; exclusive promo codes</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="mx-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;
