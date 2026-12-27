import {
  createContext,
  memo,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactElement,
} from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import Split from "lucide-react-native/icons/split";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import type { PluginIcon } from "@getpaseo/plugin/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { PluginForkMenuItemKey } from "@/plugins/fork-menu-items/model";
import { PluginIconView } from "@/plugins/icons";
import { ICON_SIZE, type Theme } from "@/styles/theme";

export type AssistantForkTarget = "tab" | "workspace";
/** What the user picked in the fork menu: one of Paseo's targets or a plugin item. */
export type ForkMenuSelection = AssistantForkTarget | PluginForkMenuItemKey;

/** A plugin's row in the fork menu, after Paseo's own targets. */
export interface ForkMenuPluginItem {
  key: PluginForkMenuItemKey;
  title: string;
  icon?: PluginIcon;
}

const NO_PLUGIN_ITEMS: readonly ForkMenuPluginItem[] = [];

/**
 * The plugin items every fork menu of one agent's chat shows. The chat provides them once so the
 * memoized turn footers between it and the menus don't each carry them.
 */
export const ForkMenuPluginItemsContext =
  createContext<readonly ForkMenuPluginItem[]>(NO_PLUGIN_ITEMS);

interface AssistantForkMenuProps {
  onFork: (target: ForkMenuSelection) => Promise<void> | void;
  testID?: string;
}

const ThemedSplit = withUnistyles(Split);
const ThemedPluginIcon = withUnistyles(PluginIconView);

const foregroundColorMapping = (theme: Theme) => ({ color: theme.colors.foreground });
const foregroundMutedColorMapping = (theme: Theme) => ({ color: theme.colors.foregroundMuted });

export const AssistantForkMenu = memo(function AssistantForkMenu({
  onFork,
  testID = "assistant-fork-menu",
}: AssistantForkMenuProps) {
  const { t } = useTranslation();
  const pluginItems = useContext(ForkMenuPluginItemsContext);
  const [isOpen, setIsOpen] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<ForkMenuSelection | null>(null);
  const isLocked = pendingTarget !== null;

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next && pendingTarget !== null) return;
      setIsOpen(next);
    },
    [pendingTarget],
  );

  const handleSelect = useCallback(
    (target: ForkMenuSelection) => async () => {
      if (isLocked) return;
      setPendingTarget(target);
      try {
        await onFork(target);
      } finally {
        setPendingTarget(null);
        setIsOpen(false);
      }
    },
    [isLocked, onFork],
  );

  const triggerStyle = useCallback(
    () => [styles.trigger, isLocked ? styles.triggerDisabled : null],
    [isLocked],
  );

  const tooltipContent = useMemo(
    () => (
      <TooltipContent side="top" align="center" offset={8}>
        <Text style={styles.tooltipText}>{t("message.actions.forkMenu")}</Text>
      </TooltipContent>
    ),
    [t],
  );

  const forkIcon = useMemo(
    () => <ThemedSplit size={ICON_SIZE.sm} uniProps={foregroundColorMapping} />,
    [],
  );

  const pluginItemIcons = useMemo(() => {
    const icons = new Map<PluginForkMenuItemKey, ReactElement>();
    for (const item of pluginItems) {
      icons.set(
        item.key,
        item.icon === undefined ? (
          forkIcon
        ) : (
          <ThemedPluginIcon
            icon={item.icon}
            size={ICON_SIZE.sm}
            uniProps={foregroundColorMapping}
          />
        ),
      );
    }
    return icons;
  }, [forkIcon, pluginItems]);

  return (
    <DropdownMenu open={isOpen} onOpenChange={handleOpenChange}>
      <Tooltip delayDuration={250} enabledOnDesktop enabledOnMobile={false}>
        <TooltipTrigger asChild>
          <View style={styles.triggerSlot} collapsable={false}>
            <DropdownMenuTrigger
              accessibilityLabel={t("message.actions.forkMenu")}
              accessibilityRole="button"
              disabled={isLocked}
              style={triggerStyle}
              testID={`${testID}-trigger`}
            >
              {({ hovered, open }) => (
                <ThemedSplit
                  size={ICON_SIZE.sm}
                  uniProps={hovered || open ? foregroundColorMapping : foregroundMutedColorMapping}
                />
              )}
            </DropdownMenuTrigger>
          </View>
        </TooltipTrigger>
        {tooltipContent}
      </Tooltip>
      <DropdownMenuContent align="start" minWidth={220} side="bottom" testID={`${testID}-content`}>
        <DropdownMenuItem
          closeOnSelect={false}
          disabled={isLocked && pendingTarget !== "tab"}
          leading={forkIcon}
          onSelect={handleSelect("tab")}
          status={pendingTarget === "tab" ? "pending" : undefined}
          testID={`${testID}-new-tab`}
        >
          {t("message.actions.forkInNewTab")}
        </DropdownMenuItem>
        <DropdownMenuItem
          closeOnSelect={false}
          disabled={isLocked && pendingTarget !== "workspace"}
          leading={forkIcon}
          onSelect={handleSelect("workspace")}
          status={pendingTarget === "workspace" ? "pending" : undefined}
          testID={`${testID}-new-workspace`}
        >
          {t("message.actions.forkInNewWorkspace")}
        </DropdownMenuItem>
        {pluginItems.length > 0 ? <DropdownMenuSeparator /> : null}
        {pluginItems.map((item) => (
          <DropdownMenuItem
            key={item.key}
            closeOnSelect={false}
            disabled={isLocked && pendingTarget !== item.key}
            leading={pluginItemIcons.get(item.key)}
            onSelect={handleSelect(item.key)}
            status={pendingTarget === item.key ? "pending" : undefined}
            testID={`${testID}-${item.key.replace(/[:/]/g, "-")}`}
          >
            {item.title}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

const styles = StyleSheet.create((theme) => ({
  trigger: {
    padding: theme.spacing[1],
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  triggerDisabled: {
    opacity: theme.opacity[50],
  },
  triggerSlot: {
    alignSelf: "center",
  },
  tooltipText: {
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
  },
}));
