import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Package,
  Truck,
  Receipt,
  Boxes,
  Database,
  History,
  Clock
} from 'lucide-react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import LiquidNavbar from './components/ui/liquid-glass-navbar';
import Dashboard from './pages/Dashboard';
import PendingOrders from './pages/PendingOrders';
import ProductManagement from './pages/ProductManagement';
import VehicleManagement from './pages/VehicleManagement';
import Inventory from './pages/Inventory';
import CloudDrive from './pages/CloudDrive';
import StockTransactions from './pages/StockTransactions';

import FirmSelectionScreen from './components/FirmSelectionScreen';
import AuthScreen from './components/AuthScreen';
import { FIRMS } from './constants/firms';

import InvoiceModal from './components/InvoiceModal';
import StockMovementModal from './components/StockMovementModal';
import PrintBillModal from './components/PrintBillModal';
import WhatsAppModal from './components/WhatsAppModal';
import PublicBillView from './components/PublicBillView';
import OrderConfirmationModal from './components/OrderConfirmationModal';
import { clientMicroPdf } from './utils/microPdfGenerator';
import { formatWhatsAppMessage } from './utils/whatsappUtils';

import { supabase, isConfigured } from './config/supabaseClient';
import { inventoryService } from './services/inventoryService';
import { billingService } from './services/billingService';
import { driveService } from './services/driveService';
import { vehicleService } from './services/vehicleService';
import { workActivityService } from './services/workActivityService';
import { authService } from './services/authService';
import { pendingOrdersService } from './services/pendingOrdersService';
import { woodCategoryService } from './services/woodCategoryService';

// One-time auto purge of legacy demo cache keys across client browsers
const SYSTEM_CACHE_VERSION = 'shashwat_v10_delete_fix';
if (typeof window !== 'undefined' && localStorage.getItem('shashwat_system_version') !== SYSTEM_CACHE_VERSION) {
  localStorage.removeItem('shashwat_invoices_cache');
  localStorage.removeItem('shashwat_inventory_cache');
  localStorage.removeItem('shashwat_transactions_cache');
  localStorage.removeItem('shashwat_drive_cache');
  localStorage.removeItem('shashwat_vehicles_cache');
  localStorage.setItem('shashwat_system_version', SYSTEM_CACHE_VERSION);
}

// High-resolution photography tailored to each firm's trade:
// 1. Shashwat Woods -> Architectural Sawn Timber, Hardwood Logs & Teak Planks
const WOOD_BG_URL = "https://images.unsplash.com/photo-1546484396-fb3fc6f95f98?auto=format&fit=crop&w=2400&q=85";
// 2. Shashwat Ashapura Woods -> Architectural Plywood Sheets, Stacked Baltic Birch & Honey Veneer Grains
const PLYWOOD_BG_URL = "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=2400&q=85";

const ensureFreshFirmLogo = (firm) => {
  if (!firm) return FIRMS.SHASHWAT_WOODS;
  const isAshapura = firm.id === 'shashwat_ashapura_woods' || firm.name?.toLowerCase().includes('ashapura');
  const freshDef = isAshapura ? FIRMS.SHASHWAT_ASHAPURA_WOODS : FIRMS.SHASHWAT_WOODS;
  return { ...freshDef, ...firm, logo: freshDef.logo };
};

const MODULE_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 text-amber-400" />, fx: 'glow' },
  { id: 'pending_orders', label: 'Pending Orders', icon: <Clock className="w-4 h-4 text-amber-300" />, fx: 'drop' },
  { id: 'products', label: 'Products', icon: <Package className="w-4 h-4 text-emerald-400" />, fx: 'pop' },
  { id: 'vehicles', label: 'Vehicles', icon: <Truck className="w-4 h-4 text-blue-400" />, fx: 'plane' },
  { id: 'inventory', label: 'Inventory', icon: <Boxes className="w-4 h-4 text-emerald-300" />, fx: 'spin' },
  { id: 'data', label: 'DATA', icon: <Database className="w-4 h-4 text-indigo-400" />, fx: 'wave' },
  { id: 'history', label: 'History Vault', icon: <History className="w-4 h-4 text-rose-400" />, fx: 'drop' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isGlowHigh, setIsGlowHigh] = useState(true);
  const [globalWhatsAppReport, setGlobalWhatsAppReport] = useState(false);

  // Layer 1 & 2 Auth & Firm States with Guaranteed Fresh Embedded Logos
  const [selectedFirm, setSelectedFirm] = useState(() => {
    try {
      const stored = localStorage.getItem('shashwat_firm');
      return stored ? ensureFreshFirmLogo(JSON.parse(stored)) : FIRMS.SHASHWAT_WOODS;
    } catch (e) {
      return FIRMS.SHASHWAT_WOODS;
    }
  });

  const [lastFirm, setLastFirm] = useState(() => {
    try {
      const stored = localStorage.getItem('shashwat_last_firm') || localStorage.getItem('shashwat_firm');
      return stored ? ensureFreshFirmLogo(JSON.parse(stored)) : FIRMS.SHASHWAT_WOODS;
    } catch (e) {
      return FIRMS.SHASHWAT_WOODS;
    }
  });

  const [authInitialMode, setAuthInitialMode] = useState('login');

  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('shashwat_user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  });

  // Data states
  const [inventory, setInventory] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [driveFiles, setDriveFiles] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [workLogs, setWorkLogs] = useState([]);
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [challans, setChallans] = useState([]);
  const [vendorOrders, setVendorOrders] = useState([]);
  const [avgEntries, setAvgEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  // Modal states
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [invoiceToEdit, setInvoiceToEdit] = useState(null);
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [stockModalType, setStockModalType] = useState('STOCK_IN');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState(null);
  const [whatsAppModalInvoice, setWhatsAppModalInvoice] = useState(null);

  // Order Confirmation (OC) Universal System
  const [isOrderConfirmationOpen, setIsOrderConfirmationOpen] = useState(false);
  const [orderConfirmationData, setOrderConfirmationData] = useState(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleOpenOrderConfirmation = (data = {}) => {
    setOrderConfirmationData(data);
    setIsOrderConfirmationOpen(true);
  };

  // Check for public bill viewing link via query params (?bill=... or ?d=...)
  const [publicBill, setPublicBill] = useState(() => {
    try {
      if (typeof window === 'undefined') return null;
      const params = new URLSearchParams(window.location.search);
      const encodedData = params.get('d') || params.get('bill_data');
      if (encodedData) {
        const decoded = JSON.parse(decodeURIComponent(escape(atob(encodedData))));
        return decoded;
      }
      const billNo = params.get('bill') || params.get('view_bill');
      if (billNo) {
        const cached = localStorage.getItem('shashwat_invoices_cache');
        if (cached) {
          const list = JSON.parse(cached);
          const found = list.find(i => (i.invoice_number === billNo || i.id === billNo));
          if (found) return found;
        }
      }
    } catch (e) {
      console.warn('Error reading bill from URL:', e);
    }
    return null;
  });

  // Initial load when user and firm are active + cross-device sync listeners
  useEffect(() => {
    if (selectedFirm && user) {
      loadAllData();
    }
  }, [selectedFirm, user]);

  useEffect(() => {
    const refreshLogsOnly = async () => {
      try {
        const logs = await workActivityService.getLogs();
        setWorkLogs(logs || []);
      } catch (e) { }
    };
    const handleCloudConfigUpdate = () => {
      if (selectedFirm && user) loadAllData();
    };
    const handleWindowFocus = () => {
      if (selectedFirm && user && isConfigured) {
        loadAllData({ silent: true });
      }
    };
    window.addEventListener('shashwat-work-logs-updated', refreshLogsOnly);
    window.addEventListener('shashwat-cloud-config-updated', handleCloudConfigUpdate);
    window.addEventListener('focus', handleWindowFocus);
    return () => {
      window.removeEventListener('shashwat-work-logs-updated', refreshLogsOnly);
      window.removeEventListener('shashwat-cloud-config-updated', handleCloudConfigUpdate);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [selectedFirm, user]);

  // Multi-device freshness: silently re-sync from cloud every 30s while the
  // tab is visible, so entries made by another user/device appear without a
  // manual refresh (focus-return also re-syncs, via the listener above).
  useEffect(() => {
    if (!selectedFirm || !user || !isConfigured) return undefined;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadAllData({ silent: true });
      }
    }, 30000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFirm, user]);

  const loadAllData = async (opts = {}) => {
    if (!opts.silent) setLoading(true);
    try {
      // allSettled: one slow/failed module must not blank the whole app
      // (plain Promise.all rejected everything on any single failure).
      const settled = await Promise.allSettled([
        inventoryService.getItems(),
        billingService.getInvoices(),
        inventoryService.getTransactions(),
        driveService.getFiles(),
        vehicleService.getVehicles(),
        workActivityService.getLogs(),
        authService.syncUsersFromCloud(),
        pendingOrdersService.syncFromCloud(),
        woodCategoryService.syncFromCloud()
      ]);
      const values = settled.map((r) => (r.status === 'fulfilled' ? r.value : null));
      const [invRes, billRes, transRes, driveRes, vehRes, logsRes, usersRes, pendingRes] = values;

      if (invRes?.data) setInventory(invRes.data);
      if (billRes?.data) setInvoices(billRes.data);
      if (transRes?.data) setTransactions(transRes.data);
      if (driveRes?.data) setDriveFiles(driveRes.data);
      if (vehRes?.data) setVehicles(vehRes.data);
      if (logsRes) setWorkLogs(logsRes || []);
      setRegisteredUsers(usersRes || authService.getRegisteredUsers());
      if (pendingRes) {
        setChallans(pendingRes.challans || []);
        setVendorOrders(pendingRes.vendorOrders || []);
        setAvgEntries(pendingRes.avgEntries || []);
      }
    } catch (err) {
      console.error('Data loading error:', err);
    } finally {
      if (!opts.silent) setLoading(false);
      setHasLoadedOnce(true);
    }
  };

  // Auth Flow Handlers
  const handleSelectFirm = (firm) => {
    const fresh = ensureFreshFirmLogo(firm);
    setSelectedFirm(fresh);
    setLastFirm(fresh);
    localStorage.setItem('shashwat_firm', JSON.stringify(fresh));
    localStorage.setItem('shashwat_last_firm', JSON.stringify(fresh));
  };

  const handleBackToAuth = (mode = 'login') => {
    setAuthInitialMode(mode);
    const targetFirm = ensureFreshFirmLogo(lastFirm || FIRMS.SHASHWAT_WOODS);
    setSelectedFirm(targetFirm);
    if (user) {
      setUser(null);
      localStorage.removeItem('shashwat_user');
    }
  };

  const handleLoginSuccess = (authenticatedUser, firm) => {
    const fresh = ensureFreshFirmLogo(firm);
    // Never persist the password in the session object (register() returns a
    // full user record; the stored session must be password-free).
    const { password: _discardedPassword, ...safeUser } = authenticatedUser || {};
    setUser(safeUser);
    setSelectedFirm(fresh);
    localStorage.setItem('shashwat_user', JSON.stringify(safeUser));
    localStorage.setItem('shashwat_firm', JSON.stringify(fresh));
  };

  const handleSwitchFirm = () => {
    setSelectedFirm(null);
    localStorage.removeItem('shashwat_firm');
  };

  const handleToggleDivision = () => {
    const isAshapura = selectedFirm?.id === 'shashwat_ashapura_woods' || selectedFirm?.name?.toLowerCase().includes('ashapura');
    const nextFirm = isAshapura ? FIRMS.SHASHWAT_WOODS : FIRMS.SHASHWAT_ASHAPURA_WOODS;
    handleSelectFirm(nextFirm);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('shashwat_user');
  };

  const handleDeleteUserAccount = async (targetEmail) => {
    try {
      const res = await authService.deleteUserAccount(targetEmail);
      await workActivityService.logActivity({
        module: 'Auth',
        action: 'DELETED_USER_ACCOUNT',
        itemTitle: res.deletedEmail,
        details: 'Account access revoked while preserving shared Shashwat Group records',
        firmId: selectedFirm?.id
      });
      if (res.cloudError) {
        alert(`Account removed on this device, but the server delete failed (${res.cloudError.message || 'network error'}). Please check your connection and delete it again so access is revoked everywhere.`);
      }
      if (res.deletedSelf) {
        setUser(null);
        alert(`Your CRM account (${res.deletedEmail}) has been deleted. All company records remain safe.`);
      } else {
        loadAllData();
      }
      return res;
    } catch (err) {
      alert(err.message || 'Could not delete user account.');
      return null;
    }
  };

  // Actions for Items (Product & Inventory)
  const handleAddItem = async (item) => {
    const res = await inventoryService.addItem({ ...item, firm_id: item.firm_id || selectedFirm?.id });
    if (res.data) {
      setInventory(prev => [...prev.filter(i => i.id !== res.data.id), res.data]);
      if (res.transaction) {
        setTransactions(prev => [res.transaction, ...prev.filter(t => t.id !== res.transaction.id)]);
      }
      await workActivityService.logActivity({
        module: 'Inventory',
        action: 'ADDED_PRODUCT',
        itemTitle: res.data.name || item.name || item.sku || 'Product',
        details: `${res.data.category || item.category || 'Timber'} • Stock: ${res.data.current_stock ?? item.current_stock ?? 0}`,
        firmId: selectedFirm?.id
      });
      loadAllData({ silent: true });
    } else if (res.error) {
      alert(`Error adding item: ${res.error.message}`);
    }
  };

  const handleUpdateItem = async (id, updates) => {
    const res = await inventoryService.updateItem(id, updates);
    if (res.data) {
      setInventory(prev => prev.map(i => (i.id === id ? { ...i, ...res.data } : i)));
      if (res.transaction) {
        setTransactions(prev => [res.transaction, ...prev.filter(t => t.id !== res.transaction.id)]);
      }
      await workActivityService.logActivity({
        module: 'Inventory',
        action: 'UPDATED_PRODUCT',
        itemTitle: res.data.name || updates.name || id,
        firmId: selectedFirm?.id
      });
      if (res.error) alert(`Saved on this device, but cloud sync failed (${res.error.message}). Other devices will see the old version until you edit again while online.`);
      loadAllData({ silent: true });
    } else if (res.error) {
      alert(`Error updating item: ${res.error.message}`);
    }
  };

  const handleDeleteItem = async (id) => {
    const target = inventory.find(i => i.id === id);
    // Instant feedback: remove from the screen immediately instead of
    // waiting for a full reload (which made deletes look like they did
    // nothing "at once"). Rolled back by the reload below on failure.
    setInventory(prev => prev.filter(i => i.id !== id));
    const res = await inventoryService.deleteItem(id);
    if (target) {
      await driveService.archiveDeletedRecord({
        entityType: 'inventory',
        record: target,
        title: `Inventory_${target.sku || target.name}.json`,
        driveId: target.drive_id || 'drive_a',
        firmId: selectedFirm?.id
      });
    }
    if (res.error) {
      alert(`Deleted on this device, but the server delete failed (${res.error.message}). Please check your connection and delete it again so it is removed everywhere.`);
    }
    await workActivityService.logActivity({
      module: 'Inventory',
      action: 'DELETED_PRODUCT',
      itemTitle: target?.name || id,
      firmId: selectedFirm?.id
    });
    loadAllData({ silent: true });
  };

  // Actions for Invoices
  const handleCreateInvoice = async (invoiceData, sendToWhatsApp = false) => {
    const res = await billingService.createInvoice({ ...invoiceData, firm_id: invoiceData.firm_id || selectedFirm?.id });
    if (res.data) {
      await workActivityService.logActivity({
        module: 'Billing',
        action: sendToWhatsApp ? 'BILLED_AND_SENT_WHATSAPP' : 'CREATED_INVOICE',
        itemTitle: `${res.data.invoice_number} • ${res.data.customer_name}`,
        details: `Total ₹${Number(res.data.total_amount || 0).toLocaleString('en-IN')}`,
        firmId: selectedFirm?.id
      });
      loadAllData();
      // Real Cloudinary upload of the generated invoice PDF (fire-and-forget;
      // falls back to Supabase Storage/metadata record if the cloud is unreachable)
      try {
        const { blob, sizeKB } = clientMicroPdf.generateInvoicePdfBlob(res.data);
        driveService.syncCrmRecord({
          fileName: `Invoice_${res.data.invoice_number}.pdf`,
          folderCategory: 'Tax & Invoices',
          fileSizeKB: sizeKB,
          title: `Tax Invoice ${res.data.invoice_number} • ${res.data.customer_name}`,
          fileBlob: blob,
          mimeType: 'application/pdf',
          firmId: selectedFirm?.id
        }).catch(() => { });
      } catch (e) { }
      if (sendToWhatsApp) {
        // Automatically download the vector PDF file (< 8 KB)
        clientMicroPdf.downloadInvoicePdf(res.data);

        // Format WhatsApp phone number (auto-prepend 91 if 10 digits)
        let cleanPhone = (invoiceData.whatsappNo || invoiceData.customerPhone || '').replace(/\D/g, '');
        if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;

        const firmName = selectedFirm?.name || (res.data.customer_name?.includes('Plywood') ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS');
        const msgText = formatWhatsAppMessage(res.data, firmName);

        const waUrl = cleanPhone
          ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(msgText)}`
          : `https://api.whatsapp.com/send?text=${encodeURIComponent(msgText)}`;

        window.open(waUrl, '_blank');
        setWhatsAppModalInvoice(res.data);
      } else {
        setSelectedInvoiceForPrint(res.data);
        setIsPrintModalOpen(true);
      }
    } else if (res.error) {
      alert(`Error creating invoice: ${res.error.message}`);
    }
  };

  const handleUpdateInvoice = async (id, updates) => {
    const res = await billingService.updateInvoice(id, updates);
    if (res.data) {
      await workActivityService.logActivity({
        module: 'Billing',
        action: 'UPDATED_INVOICE',
        itemTitle: res.data.invoice_number || id,
        firmId: selectedFirm?.id
      });
      if (res.error) alert(`Saved on this device, but cloud sync failed (${res.error.message}). Other devices will see the old version until you edit again while online.`);
      loadAllData();
    } else if (res.error) {
      alert(`Error updating invoice: ${res.error.message}`);
    }
  };

  const handleDeleteInvoice = async (id) => {
    const target = invoices.find(inv => inv.id === id);
    setInvoices(prev => prev.filter(inv => inv.id !== id && inv.invoice_number !== id));
    const res = await billingService.deleteInvoice(id);
    if (target) {
      await driveService.archiveDeletedRecord({
        entityType: 'invoice',
        record: target,
        title: `Invoice_${target.invoice_number || target.id}.pdf`,
        driveId: target.drive_id || 'drive_a',
        firmId: selectedFirm?.id
      });
    }
    if (res.error) {
      alert(`Deleted on this device, but the server delete failed (${res.error.message}). Please check your connection and delete it again so it is removed everywhere.`);
    }
    await workActivityService.logActivity({
      module: 'Billing',
      action: 'DELETED_INVOICE',
      itemTitle: target?.invoice_number || id,
      firmId: selectedFirm?.id
    });
    loadAllData({ silent: true });
  };

  const handleRecordPayment = async (invoiceId, amount, paymentMethod) => {
    const res = await billingService.recordPayment(invoiceId, amount, paymentMethod);
    if (res.data) {
      await workActivityService.logActivity({
        module: 'Billing',
        action: 'RECORDED_PAYMENT',
        itemTitle: res.data.invoice_number || invoiceId,
        details: `₹${Number(amount || 0).toLocaleString('en-IN')} via ${paymentMethod || 'Payment'}`,
        firmId: selectedFirm?.id
      });
      if (res.error) alert(`Payment saved on this device, but cloud sync failed (${res.error.message}). Please record again / check connection so other devices stay in sync.`);
      loadAllData();
    } else if (res.error) {
      alert(`Payment error: ${res.error.message}`);
    }
  };

  // Actions for Vehicles
  const handleAddVehicle = async (vehicleData) => {
    const res = await vehicleService.addVehicle({ ...vehicleData, firm_id: vehicleData.firm_id || selectedFirm?.id });
    if (res.data) {
      await workActivityService.logActivity({
        module: 'Vehicles',
        action: 'ADDED_VEHICLE',
        itemTitle: `${res.data.vehicle_number || vehicleData.vehicle_number}`,
        details: `Driver: ${res.data.driver_name || vehicleData.driver_name || '-'}`,
        firmId: selectedFirm?.id
      });
      loadAllData();
    } else if (res.error) {
      alert(`Error adding vehicle: ${res.error.message}`);
    }
  };

  const handleUpdateVehicle = async (id, updates) => {
    const res = await vehicleService.updateVehicle(id, updates);
    if (res.data) {
      await workActivityService.logActivity({
        module: 'Vehicles',
        action: 'UPDATED_VEHICLE',
        itemTitle: res.data.vehicle_number || updates.vehicle_number || id,
        firmId: selectedFirm?.id
      });
      if (res.error) alert(`Saved on this device, but cloud sync failed (${res.error.message}). Other devices will see the old version until you edit again while online.`);
      loadAllData();
    } else if (res.error) {
      alert(`Error updating vehicle: ${res.error.message}`);
    }
  };

  const handleDeleteVehicle = async (id) => {
    const target = vehicles.find(v => v.id === id);
    setVehicles(prev => prev.filter(v => v.id !== id && v.vehicle_number !== id));
    const res = await vehicleService.deleteVehicle(id);
    if (target) {
      await driveService.archiveDeletedRecord({
        entityType: 'vehicle',
        record: target,
        title: `Vehicle_${target.vehicle_number || target.id}.json`,
        driveId: target.drive_id || 'drive_a',
        firmId: selectedFirm?.id
      });
    }
    if (res.error) {
      alert(`Deleted on this device, but the server delete failed (${res.error.message}). Please check your connection and delete it again so it is removed everywhere.`);
    }
    await workActivityService.logActivity({
      module: 'Vehicles',
      action: 'DELETED_VEHICLE',
      itemTitle: target?.vehicle_number || id,
      firmId: selectedFirm?.id
    });
    loadAllData({ silent: true });
  };

  const handleUpdateVehicleStatus = async (id, status, currentDestination) => {
    setVehicles(prev => prev.map(v => (v.id === id ? { ...v, status, ...(currentDestination ? { current_destination: currentDestination } : {}) } : v)));
    const res = await vehicleService.updateStatus(id, status, currentDestination);
    if (res.data) {
      await workActivityService.logActivity({
        module: 'Vehicles',
        action: 'UPDATED_DISPATCH_STATUS',
        itemTitle: res.data.vehicle_number || id,
        details: `${status}${currentDestination ? ` -> ${currentDestination}` : ''}`,
        firmId: selectedFirm?.id
      });
      if (res.error) alert(`Saved on this device, but cloud sync failed (${res.error.message}). Other devices may show the old status until you update again while online.`);
      loadAllData({ silent: true });
    } else if (res.error) {
      alert(`Error updating vehicle status: ${res.error.message}`);
    }
  };

  // Actions for Drive Files
  const handleUpdateFile = async (id, updates) => {
    const res = await driveService.updateFile(id, updates);
    if (res.data) {
      await workActivityService.logActivity({
        module: 'Cloud Drives',
        action: 'UPDATED_FILE',
        itemTitle: res.data.file_name || res.data.title || id,
        firmId: selectedFirm?.id
      });
      if (res.error) alert(`Saved on this device, but cloud sync failed (${res.error.message}). Other devices will see the old version until you edit again while online.`);
      loadAllData();
    } else if (res.error) {
      alert(`Error updating file: ${res.error.message}`);
    }
  };

  const handleDeleteFile = async (id) => {
    const target = driveFiles.find(f => f.id === id);
    setDriveFiles(prev => prev.filter(f => f.id !== id));
    const res = await driveService.deleteFile(id);
    if (res.error) {
      alert(`The server delete failed (${res.error.message}). Please check your connection and try again.`);
    }
    await workActivityService.logActivity({
      module: 'Cloud Drives',
      action: 'MOVED_TO_RECYCLE_OR_DELETED',
      itemTitle: target?.file_name || id,
      firmId: selectedFirm?.id
    });
    loadAllData({ silent: true });
  };

  // Actions for History Transactions
  const handleDeleteTransaction = async (id) => {
    const target = transactions.find(t => t.id === id);
    setTransactions(prev => prev.filter(t => t.id !== id));
    const res = await inventoryService.deleteTransaction(id);
    if (target) {
      await driveService.archiveDeletedRecord({
        entityType: 'transaction',
        record: target,
        title: `Transaction_${target.reference_number || target.item_name || target.id}.json`,
        driveId: target.drive_id || 'drive_a',
        firmId: selectedFirm?.id
      });
    }
    if (res.error) {
      alert(`Deleted on this device, but the server delete failed (${res.error.message}). Please check your connection and delete it again so it is removed everywhere.`);
    }
    await workActivityService.logActivity({
      module: 'Inventory',
      action: 'DELETED_TRANSACTION',
      itemTitle: target?.reference_number || target?.item_name || id,
      firmId: selectedFirm?.id
    });
    loadAllData({ silent: true });
  };

  const handleStockMovement = async ({ type, itemId, quantity, unitCost, referenceNumber, partyName, notes, driveId, cft, avg, size, timber }) => {
    let res;
    if (type === 'STOCK_IN') {
      res = await inventoryService.stockIn({ itemId, quantity, unitCost, referenceNumber, partyName, notes, driveId });
    } else {
      res = await inventoryService.stockOut({ itemId, quantity, referenceNumber, partyName, notes, driveId, cft, avg, size, timber });
    }

    if (res.error) {
      alert(`Error: ${res.error.message}`);
    } else {
      await workActivityService.logActivity({
        module: 'Inventory',
        action: type === 'STOCK_IN' ? 'STOCK_IN_ENTRY' : 'STOCK_OUT_ENTRY',
        itemTitle: `${res.data?.item?.name || referenceNumber || itemId}`,
        details: `Qty: ${quantity} • Party: ${partyName || '-'}`,
        firmId: selectedFirm?.id
      });

      // INSTANT LOCAL STATE SYNC: reflect the movement in React state right
      // away so the Dashboard KPIs / activity feed update immediately instead
      // of waiting for the full cloud re-sync round-trip.
      try {
        if (type === 'STOCK_IN') {
          const movedItem = res.data?.item;
          if (movedItem?.id) {
            setInventory(prev => prev.map(i => (i.id === movedItem.id ? { ...i, current_stock: movedItem.current_stock ?? i.current_stock } : i)));
          }
          if (res.data?.transaction) {
            setTransactions(prev => [res.data.transaction, ...prev.filter(t => t.id !== res.data.transaction.id)].filter(t => t));
          }
        } else {
          const movedItem = res.data?.item;
          if (movedItem?.id) {
            setInventory(prev => prev.map(i => (i.id === movedItem.id ? { ...i, current_stock: movedItem.current_stock ?? i.current_stock } : i)));
          }
          if (res.data?.transaction) {
            setTransactions(prev => [res.data.transaction, ...prev.filter(t => t.id !== res.data.transaction.id)].filter(t => t));
          }
        }
      } catch (e) { /* state sync is best-effort; silent reload below reconciles */ }

      loadAllData({ silent: true });
    }
  };

  const openStockModal = (type = 'STOCK_IN') => {
    setStockModalType(type);
    setIsStockModalOpen(true);
  };

  const openPrintModal = (invoice) => {
    setSelectedInvoiceForPrint(invoice);
    setIsPrintModalOpen(true);
  };

  // --------------------------------------------------------------------------
  // FACTORY RESET: Clear all local caches, wipe Supabase tables & reset state
  // --------------------------------------------------------------------------
  const handleFactoryReset = async () => {
    setLoading(true);
    try {
      // 1. Mark factory reset as done and wipe local storage keys
      localStorage.setItem('shashwat_factory_reset_done', 'true');
      localStorage.setItem('shashwat_inventory_cache', '[]');
      localStorage.setItem('shashwat_transactions_cache', '[]');
      localStorage.setItem('shashwat_invoices_cache', '[]');
      localStorage.setItem('shashwat_vehicles_cache', '[]');
      localStorage.setItem('shashwat_drive_cache', '[]');
      localStorage.setItem('shashwat_pending_challans_cache', '[]');
      localStorage.setItem('shashwat_pending_vendor_orders_cache', '[]');
      localStorage.setItem('shashwat_pending_avg_entries_cache', '[]');
      localStorage.setItem('shashwat_work_activity_log', '[]');
      localStorage.removeItem('shashwat_drive_chain_states');
      localStorage.removeItem('shashwat_deleted_inventory_ids');
      localStorage.removeItem('shashwat_deleted_transaction_ids');
      localStorage.removeItem('shashwat_deleted_invoice_ids');
      localStorage.removeItem('shashwat_deleted_vehicle_ids');
      localStorage.removeItem('shashwat_deleted_pending_ids');
      localStorage.removeItem('shashwat_registered_users');
      localStorage.removeItem('shashwat_cloud_synced_user_emails');
      localStorage.removeItem('shashwat_revoked_users');
      localStorage.removeItem('shashwat_remembered_login_email');

      // 2. If Supabase cloud database is connected, delete remote rows (preserving system config)
      if (isConfigured && supabase) {
        try {
          await supabase.from('invoice_items').delete().neq('id', '00000000-0000-0000-0000-000000000000');
          await supabase.from('invoices').delete().neq('id', '00000000-0000-0000-0000-000000000000');
          await supabase.from('stock_transactions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
          await supabase.from('inventory_items').delete().neq('id', '00000000-0000-0000-0000-000000000000');
          await supabase.from('vehicles').delete().neq('id', '00000000-0000-0000-0000-000000000000');
          await supabase.from('drive_files').delete().neq('id', '00000000-0000-0000-0000-000000000000');
          await supabase.from('pending_orders_sync').delete().neq('record_type', 'system_config');
          await supabase.from('work_activity_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
          await supabase.from('crm_users').delete().neq('id', '__factory_reset_none__');
          await supabase.from('wood_categories').delete().neq('id', '__factory_reset_none__');
        } catch (dbErr) {
          console.warn('Database clear notice:', dbErr);
        }
      }

      // 3. Clear all active react state to 0 items
      setInventory([]);
      setInvoices([]);
      setVehicles([]);
      setDriveFiles([]);
      setTransactions([]);
      setChallans([]);
      setVendorOrders([]);
      setAvgEntries([]);
      setWorkLogs([]);

      alert('CRM Factory Reset complete!\n\nAll space has been cleared and data removed completely. Your software is now 100% fresh and ready for clean data entry.');
    } catch (err) {
      alert(`Reset notice: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // (Demo-data reload removed for client delivery - the system starts empty
  // and only real entries are ever created.)

  // --------------------------------------------------------------------------
  // PUBLIC BILL VIEWER: When customer opens WhatsApp download/view link
  // --------------------------------------------------------------------------
  if (publicBill) {
    return (
      <PublicBillView
        invoice={publicBill}
        onBackToApp={() => {
          setPublicBill(null);
          try {
            window.history.replaceState({}, '', window.location.pathname);
          } catch (e) { }
        }}
      />
    );
  }

  // --------------------------------------------------------------------------
  // LAYER 1: Choose Business Division (Shashwat Woods vs Shashwat Ashapura Woods)
  // --------------------------------------------------------------------------
  if (!selectedFirm) {
    return (
      <FirmSelectionScreen
        user={user}
        lastFirm={lastFirm}
        onSelectFirm={handleSelectFirm}
        onBackToAuth={handleBackToAuth}
        onBackToDashboard={() => {
          setSelectedFirm(lastFirm || FIRMS.SHASHWAT_WOODS);
        }}
      />
    );
  }

  // --------------------------------------------------------------------------
  // LAYER 2: Authentication / Registration with Gmail OTP & Login
  // --------------------------------------------------------------------------
  if (!user) {
    return (
      <AuthScreen
        firm={selectedFirm}
        initialMode={authInitialMode}
        onBackToFirms={handleSwitchFirm}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  // --------------------------------------------------------------------------
  // LAYER 3: Main Commercial CRM & Operations System (7 Modules)
  // --------------------------------------------------------------------------
  const isAshapura = selectedFirm?.id === 'shashwat_ashapura_woods' || selectedFirm?.name?.toLowerCase().includes('ashapura');
  const currentBgImage = isAshapura ? PLYWOOD_BG_URL : WOOD_BG_URL;

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-slate-50 flex flex-col font-sans text-slate-800">
      {/* Top Navbar */}
      <Navbar
        firm={selectedFirm}
        user={user}
        onSwitchFirm={handleSwitchFirm}
        onToggleDivision={handleToggleDivision}
        onLogout={handleLogout}
        onFactoryReset={handleFactoryReset}
        onOpenWhatsAppReport={() => setGlobalWhatsAppReport(true)}
        onOpenOrderConfirmation={handleOpenOrderConfirmation}

        onDeleteOwnAccount={handleDeleteUserAccount}
        inventory={inventory}
        vehicles={vehicles}
        driveFiles={driveFiles}
        setActiveTab={setActiveTab}
        onToggleMobileMenu={() => setMobileSidebarOpen(prev => !prev)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden app-shell-body">
        {/* Left Sidebar Navigation & Wixfox Branding */}
        <Sidebar
          activeTab={activeTab === 'billing' ? 'dashboard' : activeTab}
          setActiveTab={setActiveTab}
          firm={selectedFirm}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-7xl mx-auto w-full min-h-0 overflow-y-auto">
          {loading && !hasLoadedOnce ? (
            <div className="h-64 flex items-center justify-center text-slate-400 text-sm font-semibold">
              Loading {selectedFirm?.name} operations data...
            </div>
          ) : (
            <>
              {/* Module 1: Dashboard */}
              {(activeTab === 'dashboard' || activeTab === 'billing') && (
                <Dashboard
                  firm={selectedFirm}
                  user={user}
                  registeredUsers={registeredUsers}
                  workLogs={workLogs}
                  inventory={inventory}
                  transactions={transactions}
                  invoices={invoices}
                  vehicles={vehicles}
                  driveFiles={driveFiles}
                  challans={challans}
                  vendorOrders={vendorOrders}
                  avgEntries={avgEntries}
                  onOpenStockMovement={openStockModal}
                  onOpenOrderConfirmation={handleOpenOrderConfirmation}
                  onOpenInvoiceModal={() => { setInvoiceToEdit(null); setIsInvoiceModalOpen(true); }}
                  onDeleteUserAccount={handleDeleteUserAccount}
                  onRefreshData={loadAllData}
                  setActiveTab={setActiveTab}
                />
              )}

              {/* Module 2: Pending Orders (Independent Module with Part 1 Challans, Part 2 Vendor Orders & Overview) */}
              {activeTab === 'pending_orders' && (
                <PendingOrders
                  firm={selectedFirm}
                  onRefreshHistory={loadAllData}
                  onOpenOrderConfirmation={handleOpenOrderConfirmation}
                />
              )}

              {/* Module 3: Product Management with Edit & Delete */}
              {activeTab === 'products' && (
                <ProductManagement
                  firm={selectedFirm}
                  inventory={inventory}
                  onAddItem={handleAddItem}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleDeleteItem}
                  onOpenOrderConfirmation={handleOpenOrderConfirmation}
                />
              )}

              {/* Module 3: Vehicle Management with Edit & Delete */}
              {activeTab === 'vehicles' && (
                <VehicleManagement
                  firm={selectedFirm}
                  vehicles={vehicles}
                  onAddVehicle={handleAddVehicle}
                  onUpdateVehicle={handleUpdateVehicle}
                  onDeleteVehicle={handleDeleteVehicle}
                  onUpdateStatus={handleUpdateVehicleStatus}
                  onOpenOrderConfirmation={handleOpenOrderConfirmation}
                />
              )}

              {/* Module 4: Inventory Management with Edit & Delete */}
              {activeTab === 'inventory' && (
                <Inventory
                  firm={selectedFirm}
                  inventory={inventory}
                  transactions={transactions}
                  onOpenMovement={openStockModal}
                  onAddItem={handleAddItem}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleDeleteItem}
                  onOpenOrderConfirmation={handleOpenOrderConfirmation}
                />
              )}

              {/* Module 5: DATA (Cloud Storage Drives with Chain Auto-Failover & Disaster Recovery) */}
              {activeTab === 'data' && (
                <CloudDrive
                  firm={selectedFirm}
                  user={user}
                  inventory={inventory}
                  invoices={invoices}
                  vehicles={vehicles}
                  transactions={transactions}
                  driveFiles={driveFiles}
                  onUpdateFile={handleUpdateFile}
                  onDeleteFile={handleDeleteFile}
                  onReloadData={loadAllData}
                />
              )}

              {/* Module 6: History (Audit Log) with Delete Entry */}
              {activeTab === 'history' && (
                <StockTransactions
                  firm={selectedFirm}
                  transactions={transactions}
                  invoices={invoices}
                  vehicles={vehicles}
                  inventory={inventory}
                  onDeleteTransaction={handleDeleteTransaction}
                  onPrintInvoice={openPrintModal}
                  onDeleteInvoice={handleDeleteInvoice}
                  onOpenOrderConfirmation={handleOpenOrderConfirmation}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Global Modals */}
      <InvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setInvoiceToEdit(null);
        }}
        onCreated={handleCreateInvoice}
        onUpdated={handleUpdateInvoice}
        invoiceToEdit={invoiceToEdit}
        inventoryItems={inventory}
        vehicles={vehicles}
        firm={selectedFirm}
      />

      <StockMovementModal
        isOpen={isStockModalOpen}
        onClose={() => setIsStockModalOpen(false)}
        onSave={handleStockMovement}
        inventoryItems={inventory}
        initialType={stockModalType}
      />

      <PrintBillModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        invoice={selectedInvoiceForPrint}
        firm={selectedFirm}
        onEdit={(inv) => {
          setIsPrintModalOpen(false);
          setInvoiceToEdit(inv);
          setIsInvoiceModalOpen(true);
        }}
      />

      {/* Universal Order Confirmation (OC) System Modal */}
      <OrderConfirmationModal
        isOpen={isOrderConfirmationOpen}
        onClose={() => {
          setIsOrderConfirmationOpen(false);
          setOrderConfirmationData(null);
        }}
        initialData={orderConfirmationData || {}}
        firm={selectedFirm}
        onSaveToDrive={async (file) => {
          await workActivityService.logActivity({
            module: 'Billing',
            action: 'GENERATED_ORDER_CONFIRMATION',
            itemTitle: file?.file_name || 'Order Confirmation PDF',
            firmId: selectedFirm?.id
          });
          loadAllData();
        }}
      />

      {/* Shared Team Cloud Database Setup Modal */}

      {/* Direct WhatsApp PDF Dispatch Modal */}
      {whatsAppModalInvoice && (
        <WhatsAppModal
          isOpen={Boolean(whatsAppModalInvoice)}
          onClose={() => setWhatsAppModalInvoice(null)}
          invoice={whatsAppModalInvoice}
          firm={selectedFirm}
        />
      )}

      {/* Global Executive Summary WhatsApp Modal */}
      {globalWhatsAppReport && (
        <WhatsAppModal
          isOpen={globalWhatsAppReport}
          onClose={() => setGlobalWhatsAppReport(false)}
          type="dashboard"
          data={{ invoices, inventory, vehicles }}
          firm={selectedFirm}
        />
      )}
    </div>
  );
}
