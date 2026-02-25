import { isMyMessage } from "@/local_packages/uikit-utils/src";
import { useSendbirdChat } from "@sendbird/uikit-react-native";
import classNames from "classnames";
import { Box } from "./ui/box";
import { Card } from "./ui/card";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";
import LoadingIndicator from "./LoadingIndicator";
import { SendbirdMessage } from "@/local_packages/uikit-utils/lib/typescript/src";

const PendingSuggestion = ({
  messageText,
  message,
}: {
  messageText?: string;
  message?: SendbirdMessage;
}) => {
  const { currentUser: currentSendbirdUser } = useSendbirdChat();
  const isMyMsg = isMyMessage(message, currentSendbirdUser?.userId);

  return (
    <VStack className="w-full" style={{ overflow: "hidden" }}>
      {messageText && (
        <Box
          className={classNames(
            "rounded-t-[19px] p-3  border-b-warning-600 w-full self-stretch",
            {
              "bg-[#C7EBFC]": isMyMsg,
              "bg-[#EEEEEE]": !isMyMsg,
            },
          )}
          style={{ width: "100%" }}
        >
          <Text
            className="text-[#000000E0] text-[16px] font-[400]  w-full self-stretch"
            style={{ width: "100%" }}
          >
            {messageText}
          </Text>
        </Box>
      )}

      <VStack className="w-full" style={{ overflow: "hidden" }}>
        <Card
          className="rounded-b-xl rounded-t-none bg-white border border-gray-300 border-b-4 min-w-[230px] border-b-warning-600"
          style={{ width: "100%", maxWidth: "100%" }}
        >
          <HStack
            className="flex justify-center items-center gap-4"
            style={{ overflow: "hidden" }}
          >
            <LoadingIndicator mode="light" hideOverlay size={30} />
          </HStack>
        </Card>
      </VStack>
    </VStack>
  );
};

export default PendingSuggestion;
