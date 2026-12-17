import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MoneyCell, getBalanceMeaning } from "@/components/MoneyCell";

describe("MoneyCell & Balance Meaning", () => {
  it("shouldShowDriverOwesUsForPositiveBalance", () => {
    expect(getBalanceMeaning("1482.00")).toEqual({
      label: "Driver owes us",
      tone: "receivable",
    });
    render(<MoneyCell value="1482" highlightSign showLabel />);
    expect(screen.getByText(/1,482/)).toBeInTheDocument();
    expect(screen.getByText(/Driver owes us/)).toBeInTheDocument();
  });

  it("shouldShowWeOweDriverForNegativeBalance", () => {
    expect(getBalanceMeaning("-3673.00")).toEqual({
      label: "We owe driver",
      tone: "payable",
    });
    render(<MoneyCell value="-3673" highlightSign showLabel />);
    expect(screen.getByText(/-3,673/)).toBeInTheDocument();
    expect(screen.getByText(/We owe driver/)).toBeInTheDocument();
  });

  it("shouldShowSettledForZeroBalance", () => {
    expect(getBalanceMeaning("0")).toEqual({
      label: "Settled",
      tone: "settled",
    });
  });
});
