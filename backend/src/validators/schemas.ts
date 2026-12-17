import { z } from "zod";

const decimalInput = z
  .union([z.number(), z.string()])
  .transform((val) => {
    if (typeof val === "string") {
      const trimmed = val.trim().replace(/,/g, "");
      if (trimmed === "") return "0";
      return trimmed;
    }
    return String(val);
  })
  .refine((val) => /^-?\d+(\.\d{1,2})?$/.test(val), {
    message: "Must be a valid number with up to 2 decimal places",
  });

export const loginSchema = z.object({
  username: z.string().trim().min(2, "Username is required").max(64),
  password: z.string().min(4, "Password is required").max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(4, "Current password is required").max(128),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(2, "Username or email is required").max(120),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, "Reset token is required").max(200),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username may only contain letters, numbers, ., _, -"),
  email: z.string().trim().email().optional().or(z.literal("")),
  name: z.string().trim().min(2).max(100),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  role: z.enum(["ADMIN", "BPO"]).default("BPO"),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional().or(z.literal("")).nullable(),
  role: z.enum(["ADMIN", "BPO"]).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional().or(z.literal("")),
  adminPassword: z.string().min(1).max(128).optional().or(z.literal("")),
});

export const createDriverSchema = z.object({
  driverCode: z.string().trim().min(2).max(32).optional(),
  name: z.string().trim().min(2, "Driver name is required").max(120),
  contactNumber: z.string().trim().min(7, "Valid contact number is required").max(20),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  joiningDate: z.string().refine((d) => !Number.isNaN(Date.parse(d)), "Invalid joining date"),
  openingBalance: decimalInput.default("0"),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  remarks: z.string().trim().max(500).optional().or(z.literal("")),
});

export const updateDriverSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  contactNumber: z.string().trim().min(7).max(20).optional(),
  address: z.string().trim().max(300).optional().nullable(),
  joiningDate: z
    .string()
    .refine((d) => !Number.isNaN(Date.parse(d)), "Invalid joining date")
    .optional(),
  openingBalance: decimalInput.optional(),
  openingBalanceReason: z.string().trim().max(300).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const createVehicleSchema = z.object({
  vehicleCode: z.string().trim().min(2).max(32).optional(),
  registrationNumber: z.string().trim().min(2, "Registration number is required").max(40),
  vehicleType: z.string().trim().min(2, "Vehicle type is required").max(60),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  details: z.string().trim().max(400).optional().or(z.literal("")),
});

export const updateVehicleSchema = z.object({
  registrationNumber: z.string().trim().min(2).max(40).optional(),
  vehicleType: z.string().trim().min(2).max(60).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  details: z.string().trim().max(400).optional().nullable(),
});

export const createTripEntrySchema = z.object({
  date: z.string().refine((d) => /^\d{4}-\d{2}-\d{2}$/.test(d), "Date must be YYYY-MM-DD"),
  driverId: z.string().min(1, "Driver is required"),
  vehicleId: z.string().min(1, "Vehicle is required"),
  tripDetails: z.string().trim().min(1, "Trip details are required").max(500),
  offAdv: decimalInput.default("0"),
  custAdv: decimalInput.default("0"),
  startKm: decimalInput.default("0"),
  fuel: decimalInput.default("0"),
  tollParking: decimalInput.default("0"),
  other: decimalInput.default("0"),
  da: decimalInput.default("0"),
  cashJama: decimalInput.default("0"),
  remark: z.string().trim().max(500).optional().or(z.literal("")),
  submissionToken: z.string().trim().max(100).optional(),
});

export const updateTripEntrySchema = z.object({
  date: z.string().refine((d) => /^\d{4}-\d{2}-\d{2}$/.test(d), "Date must be YYYY-MM-DD").optional(),
  driverId: z.string().min(1).optional(),
  vehicleId: z.string().min(1).optional(),
  tripDetails: z.string().trim().min(1).max(500).optional(),
  offAdv: decimalInput.optional(),
  custAdv: decimalInput.optional(),
  startKm: decimalInput.optional(),
  fuel: decimalInput.optional(),
  tollParking: decimalInput.optional(),
  other: decimalInput.optional(),
  da: decimalInput.optional(),
  cashJama: decimalInput.optional(),
  remark: z.string().trim().max(500).optional().nullable(),
  reason: z.string().trim().min(3, "Reason for correction is required").max(400),
});

export const reverseTripEntrySchema = z.object({
  reason: z.string().trim().min(3, "Reason for reversal is required").max(400),
});

export const updateSettingsSchema = z.object({
  companyName: z.string().trim().min(2).max(120).optional(),
  currencySymbol: z.string().trim().min(1).max(10).optional(),
  sessionTtlHours: z.coerce.number().int().min(1).max(72).optional(),
  defaultPageSize: z.coerce.number().int().min(10).max(200).optional(),
});
