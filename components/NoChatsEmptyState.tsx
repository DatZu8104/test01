import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";

interface NoChatsEmptyStateProps {
  onStartNewChat: () => void;
  onInviteNewUser: () => void;
  inviteButtonRef?: React.RefObject<View>;
}

const NoChatsEmptyState = ({
  onStartNewChat,
  onInviteNewUser,
  inviteButtonRef,
}: NoChatsEmptyStateProps) => {
  const { t } = useTranslation("project");

  return (
    <Center className="flex-1 pb-12">
      <VStack className="items-center gap-6">
        <Box>
          <Image
            source={require("@/assets/images/invite.png")}
            style={{ width: 200, height: 200 }}
            contentFit="contain"
          />
        </Box>

        <VStack className="items-center gap-2 px-6">
          <Heading
            size="xl"
            className="text-typography-900 font-semibold text-center"
          >
            {t("emptyState.noChats")}
          </Heading>
          <Text className="text-typography-700 text-center text-sm">
            {t("emptyState.startConversation")}
          </Text>
        </VStack>

        <VStack className="items-center gap-2">
          <TouchableOpacity
            className="bg-[#1B3E72] rounded-full px-8 py-2"
            onPress={onStartNewChat}
          >
            <Text className="text-white font-semibold text-base">
              {t("emptyState.startNewChat")}
            </Text>
          </TouchableOpacity>

          <Text className="text-typography-700 text-sm">
            {t("emptyState.or")}
          </Text>

          <View ref={inviteButtonRef} collapsable={false}>
            <TouchableOpacity
              className="flex-row items-center gap-2"
              onPress={onInviteNewUser}
            >
              <Feather name="user-plus" size={18} color="#1B3E72" />
              <Text className="text-[#1B3E72] font-semibold text-base">
                {t("emptyState.inviteNewUser")}
              </Text>
            </TouchableOpacity>
          </View>
        </VStack>
      </VStack>
    </Center>
  );
};

export default NoChatsEmptyState;
