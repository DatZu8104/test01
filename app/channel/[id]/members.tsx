import React from "react";

import { CHANNEL_TYPE } from "@/constants";
import { getChannelByChannelUrl, getChannelType } from "@/utils";
import { createGroupChannelMembersFragment } from "@sendbird/uikit-react-native";
import { useRouter } from "expo-router";

const GroupChannelMembersFragment = createGroupChannelMembersFragment();

const GroupChannelMembersScreen = () => {
  const { channel } = getChannelByChannelUrl();
  const router = useRouter();

  if (!channel) return null;

  return (
    <GroupChannelMembersFragment
      channel={channel}
      onPressHeaderLeft={() => {
        router.back();
      }}
      onPressHeaderRight={() => {
        // Prevent navigation to invitation screen for direct message channels
        const channelType = getChannelType(channel.data);
        if (channelType === CHANNEL_TYPE.DIRECT) return;
        router.navigate({
          pathname: "/channel/[id]/invitation",
          params: { id: channel.url },
        });
      }}
    />
  );
};

export default GroupChannelMembersScreen;
