import { Car, FileCheck2, ShieldCheck, UserCheck } from "lucide-react";

const ICON_MAP = {
  car: { Icon: Car, style: "bg-blue-50 text-blue-600" },
  driver: { Icon: UserCheck, style: "bg-emerald-50 text-emerald-600" },
  policy: { Icon: FileCheck2, style: "bg-amber-50 text-amber-600" },
  shield: { Icon: ShieldCheck, style: "bg-slate-100 text-slate-900" },
};

function RentalModesStrip({ highlights = [] }) {
  if (highlights.length === 0) {
    return null;
  }

  return (
    <section id="how-it-works" className="py-16">
      <div className="mx-auto max-w-7xl px-5">
        <div className="mb-8">
          <span className="mb-2 inline-block text-xs font-bold tracking-wider text-blue-600 uppercase">
            Flexible Rentals
          </span>
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Choose How You Ride
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Built for city errands, airport transfers, and weekend outstation journeys.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((card) => {
            const config = ICON_MAP[card.iconKey] || ICON_MAP.car;
            const Icon = config.Icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div
                  className={`mb-4 grid h-11 w-11 place-items-center rounded-xl ${config.style}`}
                >
                  <Icon size={22} />
                </div>
                <h3 className="mb-2 text-base font-bold text-slate-900">
                  {card.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-500">
                  {card.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default RentalModesStrip;
