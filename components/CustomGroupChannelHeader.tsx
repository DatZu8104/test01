import React, { useContext } from "react";

import { useLocalization, useSendbirdChat } from "@sendbird/uikit-react-native";
import {
  Box,
  Header,
  Icon,
  createStyleSheet,
  useHeaderStyle,
} from "@sendbird/uikit-react-native-foundation";
import { isDefaultCoverImage } from "@sendbird/uikit-utils";

import CustomSendBirdAvatar from "@/components/CustomSendBirdAvatar";
import ChannelCover from "@/local_packages/uikit-react-native/src/components/ChannelCover";
import { GroupChannelContexts } from "@/local_packages/uikit-react-native/src/domain/groupChannel/module/moduleContext";
import { TypingIndicatorType } from "@/local_packages/uikit-react-native/src/types";
import { generateGroupChannelTitle } from "@/utils";

import type { GroupChannelProps } from "@/local_packages/uikit-react-native/src/domain/groupChannel/types";

const isPublicGroupChannel = (channelData?: string): boolean => {
  try {
    if (!channelData) {
      return false;
    }

    const parsedData = JSON.parse(channelData) as {
      isPublicGroup?: boolean;
    };
    return parsedData.isPublicGroup === true;
  } catch {
    return false;
  }
};

const CustomGroupChannelHeader = ({
  shouldHideRight,
  onPressHeaderLeft,
  onPressHeaderRight,
  renderCustomHeader,
}: GroupChannelProps["Header"]) => {
  const { sbOptions, currentUser } = useSendbirdChat();
  const { channel } = useContext(GroupChannelContexts.Fragment);
  const { typingUsers } = useContext(GroupChannelContexts.TypingIndicator);
  const { STRINGS } = useLocalization();
  const { HeaderComponent } = useHeaderStyle();

  const renderSubtitle = () => {
    const subtitle = STRINGS.LABELS.TYPING_INDICATOR_TYPINGS(typingUsers);

    if (!subtitle) {
      return null;
    }
    if (!sbOptions.uikit.groupChannel.channel.enableTypingIndicator) {
      return null;
    }
    if (
      !sbOptions.uikit.groupChannel.channel.typingIndicatorTypes.has(
        TypingIndicatorType.Text,
      )
    ) {
      return null;
    }

    return (
      <Header.Subtitle style={styles.subtitle}>{subtitle}</Header.Subtitle>
    );
  };

  const title = generateGroupChannelTitle(
    channel.members,
    channel.memberCount,
    channel.name,
    channel.data,
    currentUser?.userId,
    channel.cachedMetaData,
  );
  const isPublicGroup = isPublicGroupChannel(channel.data);
  const shouldShowPublicGroupAvatar =
    isPublicGroup && isDefaultCoverImage(channel.coverUrl || "");
  const publicGroupAvatarName = channel.name?.trim() || title || "";
  const isHidden = shouldHideRight();

  return (
    <HeaderComponent
      clearTitleMargin
      title={
        <Box style={styles.titleContainer}>
          {shouldShowPublicGroupAvatar ? (
            <CustomSendBirdAvatar
              name={publicGroupAvatarName}
              size={34}
              containerStyle={styles.avatarGroup}
            />
          ) : (
            <ChannelCover
              channel={channel}
              size={34}
              containerStyle={styles.avatarGroup}
            />
          )}
          <Box flexShrink={1} alignItems="flex-start">
            <Header.Title h2>{title}</Header.Title>
            {renderSubtitle()}
          </Box>
        </Box>
      }
      left={<Icon icon="arrow-left" />}
      onPressLeft={onPressHeaderLeft}
      right={isHidden ? null : <Icon icon="info" />}
      onPressRight={isHidden ? undefined : onPressHeaderRight}
    >
      {renderCustomHeader && renderCustomHeader()}
    </HeaderComponent>
  );
};

const styles = createStyleSheet({
  titleContainer: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
  },
  avatarGroup: {
    marginEnd: 8,
  },
  subtitle: {
    marginTop: 2,
  },
});

export default CustomGroupChannelHeader;
