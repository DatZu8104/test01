import Input from "@/components/Input";
import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerHeader,
} from "@/components/ui/drawer";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { createGroupChannelListFragment } from "@sendbird/uikit-react-native";

import React, { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import ChannelPreview from "./ChannelPreview";

import { GroupChannel } from "@sendbird/chat/groupChannel";
import { TouchableOpacity, useWindowDimensions } from "react-native";
import { TabBar, TabView } from "react-native-tab-view";

import { Ionicons } from "@expo/vector-icons";
import classNames from "classnames";
import { Box } from "./ui/box";
import { HStack } from "./ui/hstack";
import { SearchIcon } from "./ui/icon";

const GroupChannelListFragment = createGroupChannelListFragment({
  Header: () => null,
});

const TABS = [
  {
    key: "ongoing",
    title: "Ongoing",
  },
  {
    key: "completed",
    title: "Completed",
  },
];

const renderTabBar = (props: any) => (
  <TabBar
    {...props}
    indicatorStyle={{ borderBottomColor: "black", borderBottomWidth: 2 }}
    indicatorContainerStyle={{
      borderBottomColor: "#F2F2F2",
      borderBottomWidth: 1,
    }}
    style={{ backgroundColor: "white" }}
    tabStyle={{
      color: "black",
      display: "flex",
      alignItems: "left",
      justifyContent: "left",
      flexDirection: "row",
      gap: 4,
      width: "auto",
    }}
    activeColor="black"
    inactiveColor="gray"
  />
);

const ProjectDrawer = ({
  onPressChannel,
  showDrawer,
  setShowDrawer,
  alwaysOpen,
}: {
  onPressChannel: (channel: GroupChannel) => void;
  alwaysOpen?: boolean;
  showDrawer?: boolean;
  setShowDrawer?: (showDrawer: boolean) => void;
}) => {
  const [index, setIndex] = useState(0);
  const layout = useWindowDimensions();

  const renderScene = ({
    route,
    onPress,
    onSearch,
  }: {
    route: any;
    onPress: (channel: GroupChannel) => void;
    onSearch: (text: string) => void;
  }) => {
    return (
      <>
        <HStack className="w-full gap-4 mt-4 mb-2">
          <Input
            className="flex-1"
            placeholder="Search..."
            size="lg"
            icon={SearchIcon}
          />
          <Box className="items-center justify-center">
            <TouchableOpacity
              className="bg-background-0 p-2 rounded-lg"
              onPress={() => {}}
            >
              <Ionicons name="list-outline" size={24} />
            </TouchableOpacity>
          </Box>
        </HStack>
        <GroupChannelListFragment
          key={`${route.key} group-channel-list-fragment`}
          onPressCreateChannel={() => {}}
          renderGroupChannelPreview={(props) => (
            <ChannelPreview
              channel={props.channel}
              onPress={props.onPress}
              key={props.channel._url}
            />
          )}
          onPressChannel={onPress}
        />
      </>
    );
  };

  return (
    <Drawer
      isOpen={showDrawer}
      size="full"
      onClose={() => {
        if (alwaysOpen) {
          return;
        }
        setShowDrawer && setShowDrawer(false);
      }}
      anchor="left"
    >
      <DrawerBackdrop />
      <DrawerContent className="w-[90%] rounded-e-3xl bg-white">
        <SafeAreaView className="flex-1">
          <DrawerHeader>
            <VStack className="w-full gap-4 mb-2">
              <Text size="3xl" className="text-typography-0 font-bold">
                Projects
              </Text>
            </VStack>
          </DrawerHeader>
          <TabView
            navigationState={{ index, routes: TABS }}
            renderScene={({ route }) =>
              renderScene({
                route,
                onPress: (channel) => {
                  onPressChannel(channel);
                },
                onSearch: (text) => {},
              })
            }
            commonOptions={{
              label: ({ route, focused }) => (
                <Text
                  className={classNames("text-xl font-bold text-[#A6A6A6]", {
                    "text-black": focused,
                  })}
                >
                  {route.title}
                </Text>
              ),
            }}
            onIndexChange={setIndex}
            renderTabBar={renderTabBar}
            initialLayout={{ width: layout.width }}
          />
        </SafeAreaView>
      </DrawerContent>
    </Drawer>
  );
};

export default ProjectDrawer;
