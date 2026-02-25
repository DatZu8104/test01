import React from "react";

import { useGroupChannel } from "@sendbird/uikit-chat-hooks";
import {
  createGroupChannelNotificationsFragment,
  useSendbirdChat,
} from "@sendbird/uikit-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

const GroupChannelNotificationsFragment =
  createGroupChannelNotificationsFragment();
const GroupChannelNotificationsScreen = () => {
  const { id } = useLocalSearchParams();
  const channelUrl = id as string;
  const router = useRouter();
  const { sdk } = useSendbirdChat();
  const { channel } = useGroupChannel(sdk, channelUrl);
  if (!channel) return null;

  return (
    <GroupChannelNotificationsFragment
      channel={channel}
      onPressHeaderLeft={() => {
        router.back();
      }}
    />
  );
};

export default GroupChannelNotificationsScreen;
