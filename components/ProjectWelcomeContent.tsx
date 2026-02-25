import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { Image } from "expo-image";
import { Alert, TouchableOpacity } from "react-native";
import LoadingIndicator from "./LoadingIndicator";

interface ProjectWelcomeContentProps {
  onJoin: () => void;
  onReject: () => void;
  projectName?: string;
  isLoading?: boolean;
}

const ProjectWelcomeContent = ({
  onJoin,
  onReject,
  projectName = "",
  isLoading = false,
}: ProjectWelcomeContentProps) => {
  const handleReject = () => {
    Alert.alert(
      "Reject invitation?",
      "If you change your mind, you will need to be re-invited",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Reject",
          onPress: onReject,
          style: "destructive",
        },
      ],
    );
  };

  return (
    <VStack className="items-center py-8">
      {isLoading && (
        <LoadingIndicator
          overlay={true}
          mode="dark"
          size={80}
          overlayBackgroundColor="rgba(255, 255, 255, 0.8)"
        />
      )}

      <Box className="mb-8">
        <Image
          source={require("@/assets/images/invite.png")}
          style={{ width: 200, height: 200 }}
          contentFit="contain"
        />
      </Box>

      <VStack className="items-center mb-8">
        <Heading
          size="2xl"
          className="text-typography-800 mb-2 text-center text-xl font-semibold"
        >
          Welcome!
        </Heading>
        <Text className="text-typography-700 text-center text-base mb-3">
          You've been invited to
        </Text>
        <Heading size="xl" className="text-info-600 text-center font-semibold">
          {projectName}
        </Heading>
      </VStack>

      <TouchableOpacity
        className="bg-[#1B3E72] rounded-full w-64 py-3 mb-3"
        onPress={onJoin}
      >
        <Center>
          <Text className="text-white font-semibold text-base">
            Join project!
          </Text>
        </Center>
      </TouchableOpacity>

      <VStack className="items-center">
        <Text className="text-typography-700 text-center text-sm">
          Did you receive this invitation accidentally?
        </Text>
        <TouchableOpacity onPress={handleReject}>
          <Text className="text-typography-700 text-center text-sm underline">
            Reject invite
          </Text>
        </TouchableOpacity>
      </VStack>
    </VStack>
  );
};

export default ProjectWelcomeContent;
