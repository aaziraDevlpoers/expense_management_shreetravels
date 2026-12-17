import type DecimalType from "decimal.js";

export interface TripFinancialAmounts {
  offAdv: DecimalType.Value;
  custAdv: DecimalType.Value;
  fuel: DecimalType.Value;
  tollParking: DecimalType.Value;
  other: DecimalType.Value;
  da: DecimalType.Value;
  cashJama: DecimalType.Value;
}

export function createFinanceHelpers(Decimal: typeof DecimalType) {
  Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

  function toDecimal(value: DecimalType.Value | null | undefined): DecimalType {
    if (value === null || value === undefined || value === "") {
      return new Decimal(0);
    }
    return new Decimal(value.toString()).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  /**
   * TRIP BALANCE = (OFF ADV + CUST ADV) - (FUEL + TOLL/P + OTHER + DA + CASH JAMA)
   * Note: START KM is an odometer reading and is excluded from financial calculations.
   */
  function calculateTripBalance(amounts: TripFinancialAmounts): DecimalType {
    const offAdv = toDecimal(amounts.offAdv);
    const custAdv = toDecimal(amounts.custAdv);
    const fuel = toDecimal(amounts.fuel);
    const tollParking = toDecimal(amounts.tollParking);
    const other = toDecimal(amounts.other);
    const da = toDecimal(amounts.da);
    const cashJama = toDecimal(amounts.cashJama);

    const totalAdvances = offAdv.plus(custAdv);
    const totalExpensesAndCash = fuel
      .plus(tollParking)
      .plus(other)
      .plus(da)
      .plus(cashJama);

    return totalAdvances.minus(totalExpensesAndCash).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  /**
   * NET BALANCE = OPENING BAL + (OFF ADV + CUST ADV) - (FUEL + TOLL/P + OTHER + DA + CASH JAMA)
   */
  function calculateNetClosingBalance(
    openingBalance: DecimalType.Value,
    totals: TripFinancialAmounts
  ): DecimalType {
    return toDecimal(openingBalance)
      .plus(calculateTripBalance(totals))
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  function formatINR(value: DecimalType.Value | null | undefined): string {
    const num = Number(toDecimal(value).toFixed(2));
    return new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 2,
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    }).format(num);
  }

  return {
    toDecimal,
    calculateTripBalance,
    calculateNetClosingBalance,
    formatINR,
  };
}
