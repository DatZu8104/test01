import CustomIcon from "@/components/CustomIcon/CustomIcon";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import VersionCheck from "@/components/VersionCheck";
import { tailwindColors } from "@/constants/Colors";
import { TourRefsProvider, useTourRefs } from "@/context/TourRefsContext";
import classNames from "classnames";
import { TabList, Tabs, TabSlot, TabTrigger } from "expo-router/ui";

import React, { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const primary300 = tailwindColors.primary[300];
const tertiary = tailwindColors.tertiary[0];

const TabButton = ({
  isFocused,
  name,
  icon,
  uiRef,
  ...props
}: {
  isFocused?: boolean;
  name: string;
  icon: (color: string) => ReactElement;
  uiRef?: React.RefObject<View>;
}) => (
  <TouchableOpacity {...props}>
    <VStack
      ref={uiRef}
      className={classNames(
        "items-center justify-center",
        isFocused && "color-tertiary-0",
      )}
    >
      {icon(isFocused ? tertiary : primary300)}
      <Text
        size="sm"
        className={classNames("pt-1", isFocused && "color-tertiary-0")}
      >
        {name}
      </Text>
    </VStack>
  </TouchableOpacity>
);

export default function ProjectTabsLayout() {
  const { t } = useTranslation("project");
  const insets = useSafeAreaInsets();

  return (
    <TourRefsProvider>
      <VersionCheck />
      <Tabs>
        <TabSlot />
        <HStack
          className="bg-background-light px-4 justify-evenly items-center pt-[12] border-t border-t-[#B3B3B3]"
          style={{
            paddingBottom: insets.bottom,
          }}
        >
          <TabTrigger asChild name="projects">
            <TabButton
              name={t("tabs.projects")}
              icon={(color: string) => (
                <CustomIcon color={color} name="house" size={28} />
              )}
            />
          </TabTrigger>
          {/* <TabTrigger asChild name="todo">
          <TabButton
            name="Tasks"
            icon={(color: string) => (
              <CustomIcon color={color} name="circle-check-big" size={28} />
            )}
          />
        </TabTrigger> */}
          {/* Center camera FAB removed */}
          {/* <TabTrigger asChild name="alert">
          <TabButton
            name="Alerts"
            icon={(color: string) => (
              <CustomIcon color={color} name="octagon-alert" size={28} />
            )}
          />
        </TabTrigger> */}
          <TabTrigger asChild name="settings">
            <SettingsTabButton name={t("tabs.settings")} />
          </TabTrigger>
        </HStack>
        <TabList style={{ display: "none" }}>
          <TabTrigger
            className="w-[40] h-[40]"
            name="projects"
            href="/project/[id]/(tabs)"
          ></TabTrigger>
          <TabTrigger
            className="w-[40] h-[40]"
            name="todo"
            href="/project/[id]/(tabs)/todo"
          ></TabTrigger>
          <TabTrigger
            className="w-[40] h-[40]"
            name="alert"
            href="/project/[id]/(tabs)/alert"
          ></TabTrigger>
          <TabTrigger
            className="w-[40] h-[40]"
            name="settings"
            href="/project/[id]/(tabs)/settings"
          ></TabTrigger>
        </TabList>
      </Tabs>
    </TourRefsProvider>
  );
}

const SettingsTabButton = ({
  name,
  ...props
}: {
  name: string;
  [key: string]: any;
}) => {
  const { settingRef } = useTourRefs();

  return (
    <TabButton
      {...props}
      name={name}
      icon={(color: string) => (
        <CustomIcon color={color} name="settings" size={28} />
      )}
      uiRef={settingRef}
    />
  );
};
