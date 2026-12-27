/**
 * @vitest-environment jsdom
 */
import { i18n as testI18n } from "@/i18n/i18next";
import React, { type ReactElement } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AssistantForkMenu,
  ForkMenuPluginItemsContext,
  type ForkMenuPluginItem,
} from "./assistant-fork-menu";

void testI18n;

const { theme } = await vi.hoisted(async () => {
  const { lightTheme } = await import("@/styles/theme");
  return { theme: lightTheme };
});

vi.hoisted(() => {
  (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
});

vi.mock("react-native-unistyles", () => ({
  StyleSheet: {
    create: (factory: unknown) => (typeof factory === "function" ? factory(theme) : factory),
  },
  withUnistyles:
    (Component: React.ComponentType<Record<string, unknown>>) =>
    ({
      uniProps,
      ...rest
    }: {
      uniProps?: (theme: unknown) => Record<string, unknown>;
    } & Record<string, unknown>) => {
      const themed = uniProps ? uniProps(theme) : {};
      return React.createElement(Component, { ...rest, ...themed });
    },
}));

vi.mock("lucide-react-native/icons/split", () => ({
  default: () => <span data-icon="Split" />,
}));

vi.mock("@/plugins/icons", () => ({
  PluginIconView: ({ icon }: { icon: unknown }) => <span data-icon={String(icon)} />,
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuContent: ({ children, testID }: { children: React.ReactNode; testID?: string }) => (
    <div data-testid={testID}>{children}</div>
  ),
  DropdownMenuSeparator: () => <div role="separator" />,
  DropdownMenuItem: ({
    children,
    disabled,
    leading,
    onSelect,
    status,
    testID,
  }: {
    children: React.ReactNode;
    disabled?: boolean;
    leading?: React.ReactNode;
    onSelect?: () => void;
    status?: string;
    testID?: string;
  }) => (
    <button
      type="button"
      data-testid={testID}
      data-status={status}
      disabled={disabled}
      onClick={onSelect}
    >
      {leading}
      {children}
    </button>
  ),
  DropdownMenuTrigger: ({
    children,
    testID,
  }: {
    children: React.ReactNode | ((state: { hovered: boolean; open: boolean }) => React.ReactNode);
    testID?: string;
  }) => (
    <button type="button" data-testid={testID}>
      {typeof children === "function" ? children({ hovered: false, open: true }) : children}
    </button>
  ),
}));

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => children as ReactElement,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => children as ReactElement,
  TooltipContent: () => null,
}));

const pluginItems: ForkMenuPluginItem[] = [
  { key: "plugin:toolkit/branch", title: "Branch to new chat" },
  { key: "plugin:toolkit/summary", title: "Summarize", icon: "GitBranch" },
];

function renderMenu(onFork: (target: string) => Promise<void> | void, items = pluginItems) {
  return render(
    <ForkMenuPluginItemsContext.Provider value={items}>
      <AssistantForkMenu onFork={onFork} />
    </ForkMenuPluginItemsContext.Provider>,
  );
}

function noop() {}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("AssistantForkMenu", () => {
  it("shows only Paseo's targets when no plugin adds an item", () => {
    render(<AssistantForkMenu onFork={noop} />);
    expect(screen.getByTestId("assistant-fork-menu-new-tab")).toBeTruthy();
    expect(screen.getByTestId("assistant-fork-menu-new-workspace")).toBeTruthy();
    expect(screen.queryByRole("separator")).toBeNull();
    expect(
      screen.getByTestId("assistant-fork-menu-content").querySelectorAll("button"),
    ).toHaveLength(2);
  });

  it("lists plugin items after a separator, with the fork icon as their default", () => {
    renderMenu(noop);
    const buttons = Array.from(
      screen.getByTestId("assistant-fork-menu-content").querySelectorAll("button"),
    );
    expect(buttons.map((button) => button.dataset.testid)).toEqual([
      "assistant-fork-menu-new-tab",
      "assistant-fork-menu-new-workspace",
      "assistant-fork-menu-plugin-toolkit-branch",
      "assistant-fork-menu-plugin-toolkit-summary",
    ]);
    expect(screen.getByRole("separator")).toBeTruthy();
    const branch = screen.getByTestId("assistant-fork-menu-plugin-toolkit-branch");
    expect(branch.textContent).toBe("Branch to new chat");
    expect(branch.querySelector("[data-icon]")?.getAttribute("data-icon")).toBe("Split");
    const summary = screen.getByTestId("assistant-fork-menu-plugin-toolkit-summary");
    expect(summary.querySelector("[data-icon]")?.getAttribute("data-icon")).toBe("GitBranch");
  });

  it("hands the plugin item's key to onFork and locks the menu until it settles", async () => {
    let settle: () => void = () => {};
    const onFork = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          settle = resolve;
        }),
    );
    renderMenu(onFork);

    const branch = screen.getByTestId("assistant-fork-menu-plugin-toolkit-branch");
    await act(async () => {
      fireEvent.click(branch);
    });
    expect(onFork).toHaveBeenCalledWith("plugin:toolkit/branch");
    expect(branch.dataset.status).toBe("pending");
    expect((screen.getByTestId("assistant-fork-menu-new-tab") as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(
      (screen.getByTestId("assistant-fork-menu-plugin-toolkit-summary") as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    fireEvent.click(branch);
    expect(onFork).toHaveBeenCalledTimes(1);

    await act(async () => {
      settle();
    });
    expect(branch.dataset.status).toBeUndefined();
    expect((screen.getByTestId("assistant-fork-menu-new-tab") as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("still forks with Paseo's own targets", async () => {
    const onFork = vi.fn();
    renderMenu(onFork);
    await act(async () => {
      fireEvent.click(screen.getByTestId("assistant-fork-menu-new-tab"));
    });
    expect(onFork).toHaveBeenCalledWith("tab");
  });
});
