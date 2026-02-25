import React, { useContext } from "react";
import { View } from "react-native";

import { useSendbirdChat } from "@sendbird/uikit-react-native";
import {
  Divider,
  Text,
  createStyleSheet,
} from "@sendbird/uikit-react-native-foundation";
import { isDefaultCoverImage } from "@sendbird/uikit-utils";
import { useTranslation } from "react-i18next";

import CustomSendBirdAvatar from "@/components/CustomSendBirdAvatar";
import { tailwindColors } from "@/constants/Colors";
import ChannelCover from "@/local_packages/uikit-react-native/src/components/ChannelCover";
import { GroupChannelSettingsContexts } from "@/local_packages/uikit-react-native/src/domain/groupChannelSettings/module/moduleContext";
import { generateGroupChannelTitle } from "@/utils";

import type { GroupChannelSettingsProps } from "@/local_packages/uikit-react-native/src/domain/groupChannelSettings/types";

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

const CustomGroupChannelSettingsInfo = (
  _: GroupChannelSettingsProps["Info"],
) => {
  const { t } = useTranslation("project");
  const { channel } = useContext(GroupChannelSettingsContexts.Fragment);
  const { currentUser } = useSendbirdChat();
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

  return (
    <View>
      <View style={styles.userInfoContainer}>
        {shouldShowPublicGroupAvatar ? (
          <CustomSendBirdAvatar
            name={publicGroupAvatarName}
            size={80}
            containerStyle={styles.avatarContainer}
          />
        ) : (
          <ChannelCover
            channel={channel}
            size={80}
            containerStyle={styles.avatarContainer}
          />
        )}
        <Text h1 numberOfLines={1}>
          {title}
        </Text>
        {isPublicGroup && (
          <View style={styles.publicGroupNoteContainer}>
            <Text style={styles.publicGroupNote}>
              {t("chat.publicGroupAutoInviteNote", {
                defaultValue:
                  "This is a public group. All new project members will automatically be added to this group.",
              })}
            </Text>
          </View>
        )}
      </View>
      <Divider />
    </View>
  );
};

const styles = createStyleSheet({
  container: { flex: 1 },
  userInfoContainer: {
    paddingVertical: 24,
    alignItems: "center",
    width: "100%",
  },
  avatarContainer: { marginBottom: 12 },
  publicGroupNoteContainer: {
    marginTop: 10,
    width: "100%",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: tailwindColors.info[200],
    backgroundColor: tailwindColors.info[0],
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  publicGroupNote: {
    textAlign: "center",
    color: tailwindColors.info[500],
  },
});

export default CustomGroupChannelSettingsInfo;
