import { afterEach, expect, rs, test } from "@rstest/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../src/App";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  rs.restoreAllMocks();
});

for (const action of ["login", "register"]) {
  test(`My Oasis opens after successful ${action} and allows retry`, async () => {
    rs.spyOn(window, "scrollTo").mockImplementation(() => {});
    const credentials = {
      email: "visitor@example.invalid",
      password: "test password only",
    };
    const auth = rs
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({}) })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          token: "example-session",
          user: { id: 1, email: credentials.email, preferences: {} },
        }),
      });
    rs.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
      if (url === "/api/visits") return { status: 204 };
      return auth(url, options);
    });
    render(
      <MemoryRouter initialEntries={["/my-oasis"]}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText("Log in to access My Oasis.")).toBeVisible();
    if (action === "register")
      fireEvent.click(
        screen.getByRole("button", { name: /New to PoolFinder/ }),
      );
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: credentials.email },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: credentials.password },
    });
    const submit = screen.getByRole("button", {
      name: action === "login" ? "Log in" : "Create account",
    });
    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Account service unavailable",
    );
    expect(sessionStorage.getItem("poolfinder.session")).toBeNull();
    fireEvent.click(submit);
    expect(
      await screen.findByRole("heading", { name: "My Oasis" }),
    ).toBeVisible();
    expect(auth).toHaveBeenCalledWith(
      "/api/" + action,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(credentials),
      }),
    );
    expect(sessionStorage.getItem("poolfinder.session")).toBe(
      "example-session",
    );
  });
}
