import React, { useState } from "react";

import { messageState } from "@/recoil/messageState";
import { getChannelByChannelUrl } from "@/utils";
import {
  createGroupChannelThreadFragment,
  useSendbirdChat,
} from "@sendbird/uikit-react-native";
import type {
  SendbirdFileMessage,
  SendbirdUserMessage,
} from "@sendbird/uikit-utils";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRecoilState } from "recoil";

const GroupChannelThreadFragment = createGroupChannelThreadFragment();

const GroupChannelThreadScreen = () => {
  const { startingPoint } = useLocalSearchParams();
  const { channel, channelUrl } = getChannelByChannelUrl();
  const [message, setMessage] = useRecoilState(messageState);
  const router = useRouter();
  const { sdk } = useSendbirdChat();
  const [parentMessage] = useState(
    () =>
      sdk.message.buildMessageFromSerializedData(
        message.serialized as object,
      ) as SendbirdUserMessage | SendbirdFileMessage,
  );
  if (!channel || !parentMessage || !message.serialized) return null;

  return (
    <GroupChannelThreadFragment
      channel={channel}
      parentMessage={parentMessage}
      startingPoint={Number(startingPoint)}
      onPressMediaMessage={(fileMessage, deleteMessage) => {
        // navigation.navigate(Routes.FileViewer, {
        //   serializedFileMessage: fileMessage.serialize(),
        //   deleteMessage,
        // });
      }}
      onParentMessageDeleted={() => {
        router.back();
      }}
      onChannelDeleted={() => {}}
      onPressHeaderLeft={() => {
        router.back();
      }}
      onPressHeaderSubtitle={() => {
        router.navigate({
          pathname: "/channel/[id]",
          params: { id: channelUrl },
        });
      }}
    />
  );
};

export default GroupChannelThreadScreen;
