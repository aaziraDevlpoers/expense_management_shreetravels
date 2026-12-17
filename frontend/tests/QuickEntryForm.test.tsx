import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuickEntryForm } from "@/components/QuickEntryForm";

describe("QuickEntryForm", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.startsWith("/api/drivers")) {
          return new Response(
            JSON.stringify({
              drivers: [
                { id: "d1", driverCode: "DRV-001", name: "BHARAT MAHAJAN", netBalance: "1355" },
              ],
            }),
            { status: 200 }
          );
        }
        if (url.startsWith("/api/vehicles")) {
          return new Response(
            JSON.stringify({
              vehicles: [
                { id: "v1", vehicleCode: "VEH-001", registrationNumber: "4685", vehicleType: "SUV" },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({}), { status: 200 });
      })
    );
  });

  it("shouldCalculateLiveTripBalancePreviewWhileIgnoringStartKm", async () => {
    render(<QuickEntryForm showDriverPreview={false} />);

    await waitFor(() => {
      expect(screen.getByText(/BHARAT MAHAJAN/)).toBeInTheDocument();
    });

    const inputs = screen.getAllByRole("spinbutton");
    // Order: OFF ADV, CUST ADV, START KM, FUEL, TOLL/P, OTHER, DA, CASH JAMA
    fireEvent.change(inputs[0], { target: { value: "800" } });
    fireEvent.change(inputs[2], { target: { value: "45120" } }); // START KM should not affect ₹ balance
    fireEvent.change(inputs[3], { target: { value: "454" } });
    fireEvent.change(inputs[5], { target: { value: "110" } });
    fireEvent.change(inputs[6], { target: { value: "400" } });

    expect(screen.getByText(/₹ -164/)).toBeInTheDocument();
  });

  it("shouldShowValidationErrorWhenSubmittingWithoutDriver", async () => {
    render(<QuickEntryForm showDriverPreview={false} />);
    const submitBtn = screen.getByRole("button", { name: /Submit Entry/i });
    const form = submitBtn.closest("form")!;
    fireEvent.submit(form);

    expect(await screen.findByText(/Please select a driver/i)).toBeInTheDocument();
  });
});
