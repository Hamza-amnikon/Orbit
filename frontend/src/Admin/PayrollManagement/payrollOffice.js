import { useState } from "react";

const STORAGE_KEY = "spark-payroll-currency";

export const payrollOfficeLabel = (currency) =>
    currency === "AED" ? "Amnikon Dubai (AED)" : "Turbhe (INR)";

export const employeePayrollCurrency = (location) => {
    const office = String(location || "").toLowerCase();
    if (office.includes("dubai")) return "AED";
    if (office.includes("turbhe")) return "INR";
    return null;
};

export const payrollRunCurrency = (run) =>
    String(run?.currency || run?.Currency || "INR").toUpperCase();

export const formatPayrollMoney = (amount, currency) =>
    new Intl.NumberFormat(currency === "AED" ? "en-AE" : "en-IN", {
        style: "currency",
        currency: currency === "AED" ? "AED" : "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(Number(amount) || 0);

export function usePayrollCurrency() {
    const [currency, setCurrency] = useState(() =>
        localStorage.getItem(STORAGE_KEY) === "AED" ? "AED" : "INR"
    );
    const selectCurrency = (next) => {
        if (next !== "INR" && next !== "AED") return;
        localStorage.setItem(STORAGE_KEY, next);
        setCurrency(next);
    };
    return [currency, selectCurrency];
}
