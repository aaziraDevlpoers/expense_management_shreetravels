import { Router } from "express";
import multer from "multer";
import * as authCtrl from "../controllers/auth.controller";
import * as usersCtrl from "../controllers/users.controller";
import * as driversCtrl from "../controllers/drivers.controller";
import * as vehiclesCtrl from "../controllers/vehicles.controller";
import * as entriesCtrl from "../controllers/entries.controller";
import * as carEntriesCtrl from "../controllers/car-entries.controller";
import * as officeExpCtrl from "../controllers/office-expenses.controller";
import * as reportsCtrl from "../controllers/reports.controller";
import * as importExportCtrl from "../controllers/import-export.controller";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const router = Router();

router.get("/health", (_req, res) => res.json({ status: "ok" }));

// Auth
router.post("/auth/login", authCtrl.login);
router.post("/auth/logout", authCtrl.logout);
router.get("/auth/me", authCtrl.me);
router.post("/auth/change-password", authCtrl.changePassword);
router.post("/auth/forgot-password", authCtrl.forgotPassword);
router.post("/auth/reset-password", authCtrl.resetPassword);

// Users
router.get("/users", usersCtrl.listUsers);
router.post("/users", usersCtrl.createUser);
router.patch("/users/:id", usersCtrl.updateUser);
router.delete("/users/:id", usersCtrl.deleteUser);
router.post("/users/:id/revoke-session", usersCtrl.revokeUserSession);

// Drivers
router.get("/drivers", driversCtrl.listDrivers);
router.post("/drivers", driversCtrl.createDriver);
router.get("/drivers/:id", driversCtrl.getDriverLedger);
router.patch("/drivers/:id", driversCtrl.updateDriver);
router.delete("/drivers/:id", driversCtrl.deleteDriver);

// Vehicles
router.get("/vehicles", vehiclesCtrl.listVehicles);
router.post("/vehicles", vehiclesCtrl.createVehicle);
router.patch("/vehicles/:id", vehiclesCtrl.updateVehicle);
router.delete("/vehicles/:id", vehiclesCtrl.deleteVehicle);

// Entries
router.get("/entries", entriesCtrl.listEntries);
router.post("/entries", entriesCtrl.createEntry);
router.get("/entries/:id", entriesCtrl.getEntry);
router.patch("/entries/:id", entriesCtrl.updateEntry);
router.post("/entries/:id/reverse", entriesCtrl.reverseEntry);

// Car Entries
router.get("/car-entries", carEntriesCtrl.listCarEntries);
router.post("/car-entries", carEntriesCtrl.createCarEntry);
router.patch("/car-entries/:id", carEntriesCtrl.updateCarEntry);
router.delete("/car-entries/:id", carEntriesCtrl.deleteCarEntry);

// Office Expenses
router.get("/office-expenses", officeExpCtrl.listOfficeExpenses);
router.post("/office-expenses", officeExpCtrl.createOfficeExpense);
router.patch("/office-expenses/:id", officeExpCtrl.updateOfficeExpense);
router.delete("/office-expenses/:id", officeExpCtrl.deleteOfficeExpense);

// Reports, Summary, Dashboard, Audit, Settings
router.get("/summary", reportsCtrl.getSummary);
router.get("/dashboard", reportsCtrl.getDashboard);
router.get("/reports", reportsCtrl.getReports);
router.get("/reports/company-sheet", reportsCtrl.getCompanyReport);
router.get("/audit", reportsCtrl.getAuditLogs);
router.get("/settings", reportsCtrl.getSettings);
router.patch("/settings", reportsCtrl.updateSettings);

// Excel & PDF Import/Export
router.post("/import/excel", upload.single("file"), importExportCtrl.importExcel);
router.get("/export/excel", importExportCtrl.exportExcel);
router.get("/export/pdf", importExportCtrl.exportPdf);

export default router;
