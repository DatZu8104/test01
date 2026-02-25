import React from "react";

import { createGroupChannelCreateFragment } from "@sendbird/uikit-react-native";
import type { SendbirdUser } from "@sendbird/uikit-utils";
import { useRouter } from "expo-router";

const GroupChannelCreateFragment =
  createGroupChannelCreateFragment<SendbirdUser>();

const GroupChannelCreateScreen = () => {
  const router = useRouter();

  return (
    <GroupChannelCreateFragment
      channelType={"GROUP"}
      onBeforeCreateChannel={(channelParams) => {
        return channelParams;
      }}
      onCreateChannel={async (channel) => {
        router.navigate({
          pathname: "/channel/[id]",
          params: { id: channel.url },
        });
      }}
      onPressHeaderLeft={() => {
        router.back();
      }}
    />
  );
};

export default GroupChannelCreateScreen;
