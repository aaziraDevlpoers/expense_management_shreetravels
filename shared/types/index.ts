export type UserRole = "ADMIN" | "BPO";
export type RecordStatus = "ACTIVE" | "INACTIVE";

export interface AuthUser {
  id: string;
  username: string;
  email: string | null;
  name: string;
  role: UserRole;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface DriverSummaryRow {
  driverId: string;
  driverCode: string;
  driverName: string;
  status: string;
  openingBal: string;
  offAdv: string;
  custAdv: string;
  daPay: string;
  fuel: string;
  tollParking: string;
  other: string;
  da: string;
  cashJama: string;
  netBalance: string;
  tripCount: number;
}

