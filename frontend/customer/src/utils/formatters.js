export function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function getDefaultSearchDates() {
  const tomorrow = new Date(Date.now() + 86400000);
  const returnDay = new Date(Date.now() + 3 * 86400000);
  const format = (date) => date.toISOString().split("T")[0];
  return {
    pickupDate: format(tomorrow),
    returnDate: format(returnDay),
  };
}
