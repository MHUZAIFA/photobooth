import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LAYOUTS } from "@/lib/layouts";
import { LayoutPicker } from "./booth/LayoutPicker";
import { ThemeSwitcher } from "./ThemeSwitcher";

describe("ThemeSwitcher", () => {
  it("switches the theme on <html> and remembers it", async () => {
    document.documentElement.dataset.theme = "light";
    render(<ThemeSwitcher />);
    await userEvent.click(screen.getByLabelText("Change colour theme"));
    await userEvent.click(screen.getByRole("radio", { name: /Dark/ }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("sbs-theme")).toBe("dark");
  });

  it("follows the device by default and when System is picked", async () => {
    localStorage.setItem("sbs-theme", "mist");
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("dark"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(<ThemeSwitcher />);
    await userEvent.click(screen.getByLabelText("Change colour theme"));
    await userEvent.click(screen.getByRole("radio", { name: /System/ }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("sbs-theme")).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("LayoutPicker", () => {
  it("lists every layout as a labelled radio and marks Pro ones for free users", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<LayoutPicker value="classic-strip" onChange={onChange} isPro={false} />);
    expect(screen.getAllByRole("radio")).toHaveLength(LAYOUTS.length);
    expect(screen.getAllByText("Pro")).toHaveLength(LAYOUTS.filter((l) => l.pro).length);
    await userEvent.click(screen.getByRole("radio", { name: /Side by side/ }));
    expect(onChange).toHaveBeenCalledWith("side-by-side");
    rerender(<LayoutPicker value="classic-strip" onChange={onChange} isPro />);
    expect(screen.queryByText("Pro")).toBeNull();
  });
});
