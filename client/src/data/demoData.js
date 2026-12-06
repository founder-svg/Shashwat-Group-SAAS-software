// ==============================================================================
// Demo datasets removed for client delivery (factory reset).
// All seeders intentionally return empty lists so a fresh device/browser
// starts with a clean, empty CRM ready for real data entry. The exported
// names are kept so existing service imports remain valid.
// ==============================================================================

export function getTodayYMD(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDemoInventory() {
  return [];
}

export function getDemoVehicles() {
  return [];
}

export function getDemoInvoices() {
  return [];
}

export function getDemoTransactions() {
  return [];
}

export function getDemoDriveFiles() {
  return [];
}
