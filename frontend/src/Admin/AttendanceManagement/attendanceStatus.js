export const isSiteOfficeStatus = (status) =>
  String(status ?? "").trim().toLowerCase().replace(/[\s_-]+/g, " ") === "work from site office";

export const siteOfficeChipSx = {
  backgroundColor: "#0F766E !important",
  color: "#FFFFFF !important",
};
