import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";

import { User } from "@/api/sendbird";
import useGetUsers from "@/hooks/useGetUsers";
import { projectState } from "@/recoil/projectState";
import { useGroupChannel } from "@sendbird/uikit-chat-hooks";
import {
  createGroupChannelInviteFragment,
  useSendbirdChat,
} from "@sendbird/uikit-react-native";
import type { SendbirdUser } from "@sendbird/uikit-utils";
import { useRecoilState } from "recoil";

const convertToSendbirdUser = (apiUser: User): SendbirdUser => {
  return {
    userId: apiUser.user_id,
    nickname: apiUser.nickname || apiUser.nick_name,
    profileUrl: apiUser.profile_url,
    requireAuth: false,
    plainProfileUrl: apiUser.profile_url,
    metaData: {},
    connectionStatus: "offline" as any,
    isActive: true,
    lastSeenAt: null,
    preferredLanguages: null,
    friendDiscoveryKey: null,
    friendName: null,
    serialize: () => ({}),
    createMetaData: async () => ({}),
    updateMetaData: async () => ({}),
    deleteMetaData: async () => ({}),
    deleteAllMetaData: async () => {},
  } as unknown as SendbirdUser;
};

const GroupChannelInviteFragment =
  createGroupChannelInviteFragment<SendbirdUser>();

const GroupChannelInviteScreen = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const channelUrl = id as string;
  const { sdk } = useSendbirdChat();
  const { channel } = useGroupChannel(sdk, channelUrl);
  const [project, setProject] = useRecoilState(projectState);
  const { users, isLoading } = useGetUsers(project?.jiraProjectId || "");

  if (!channel) return null;

  return (
    <GroupChannelInviteFragment
      channel={channel}
      onPressHeaderLeft={() => {
        router.back();
      }}
      filterListUsers={
        users
          .filter(
            (user) =>
              user.sendbirdUser &&
              !channel.members.some(
                (member) => member.userId === user.sendbirdUser?.user_id,
              ),
          )
          .map((user) => convertToSendbirdUser(user.sendbirdUser!)) || []
      }
      onInviteMembers={(channel) => {
        router.navigate({
          pathname: "/channel/[id]",
          params: { id: channel.url },
        });
      }}
    />
  );
};

export default GroupChannelInviteScreen;
