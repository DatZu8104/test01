import React, { useContext } from "react";
import { View } from "react-native";

import { Ionicons } from "@expo/vector-icons";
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

import { tailwindColors } from "@/constants/Colors";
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
          <View style={styles.avatarGroup}>
            {shouldShowPublicGroupAvatar ? (
              <CustomSendBirdAvatar name={publicGroupAvatarName} size={34} />
            ) : (
              <ChannelCover channel={channel} size={34} />
            )}
            {isPublicGroup && (
              <View style={styles.publicBadgeContainer}>
                <View style={styles.publicBadge}>
                  <Ionicons name="megaphone" size={10} color="#FFFFFF" />
                </View>
              </View>
            )}
          </View>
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
    position: "relative",
  },
  subtitle: {
    marginTop: 2,
  },
  publicBadgeContainer: {
    position: "absolute",
    left: -10,
    bottom: -4,
    zIndex: 10,
    width: 16,
    height: 16,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  publicBadge: {
    width: 13,
    height: 13,
    borderRadius: 999,
    backgroundColor: tailwindColors.badge.goldBadge,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default CustomGroupChannelHeader;
