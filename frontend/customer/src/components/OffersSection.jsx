import { useState } from "react";
import { Check, Copy, Tag } from "lucide-react";

const THEME_CLASSES = {
  blue: "border-blue-200 bg-gradient-to-br from-blue-50 to-white",
  emerald: "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white",
  amber: "border-amber-200 bg-gradient-to-br from-amber-50 to-white",
};

function OffersSection({ offers = [], loading = false }) {
  const [copiedCode, setCopiedCode] = useState("");

  const handleCopy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? "" : prev));
      }, 2000);
    } catch {
      setCopiedCode(code);
    }
  };

  return (
    <section id="offers" className="border-y border-slate-200 bg-white py-16">
      <div className="mx-auto max-w-7xl px-5">
        <div className="mb-8">
          <span className="mb-2 inline-block text-xs font-bold tracking-wider text-blue-600 uppercase">
            Save On Every Trip
          </span>
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Exclusive Offers &amp; Coupons
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Active discount campaigns loaded dynamically from the platform database.
          </p>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-slate-50 p-6"
              />
            ))}
          </div>
        ) : offers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center text-sm text-slate-500">
            No active offers published right now.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {offers.map((offer) => {
              const isCopied = copiedCode === offer.code;
              const themeClass =
                THEME_CLASSES[offer.theme] || "border-slate-200 bg-slate-50";

              return (
                <article
                  key={offer.id}
                  className={`flex flex-col gap-3 rounded-2xl border p-6 ${themeClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
                      {offer.badge}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {offer.validTill}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">
                    {offer.title}
                  </h3>
                  <p className="flex-1 text-sm leading-relaxed text-slate-600">
                    {offer.description}
                  </p>

                  <div className="flex items-center justify-between gap-2 border-t border-dashed border-slate-200 pt-3">
                    <div className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                      <Tag size={14} className="text-blue-600" />
                      <code className="rounded-md bg-slate-900/5 px-2 py-1 font-mono text-xs">
                        {offer.code}
                      </code>
                    </div>

                    <button
                      type="button"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:text-blue-600"
                      onClick={() => handleCopy(offer.code)}
                    >
                      {isCopied ? <Check size={14} /> : <Copy size={14} />}
                      <span>{isCopied ? "Copied" : "Copy Code"}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default OffersSection;
