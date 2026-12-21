export const CURRENCY = "PKR";

// Amounts are bigint minor units (paisa) serialized as strings.
export const formatMoney = (value?: string | number | null, currency = CURRENCY) => {
  if (value === null || value === undefined || value === "") return `${currency} 0.00`;
  const major = Number(value) / 100;
  if (Number.isNaN(major)) return `${currency} 0.00`;
  return `${currency} ${major.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const toMinorUnits = (value: string | number) => String(Math.round(Number(value || 0) * 100));
export const fromMinorUnits = (value?: string | number | null) =>
  value === null || value === undefined || value === "" ? "" : String(Number(value) / 100);
