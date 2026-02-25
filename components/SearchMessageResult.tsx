import { formatDate } from "@/libs/utils";
import { TouchableOpacity } from "react-native";

import { highlightSearchText } from "@/utils/highlightText";

import CustomAvatar from "./CustomAvatar";
import { Box } from "./ui/box";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";

type Props = {
  onPress?: () => void;
  message: any;
  searchQuery?: string;
  isLastItem?: boolean;
};

export const MessagePreview = ({ message, searchQuery, isLastItem }: Props) => {
  return (
    <HStack className="gap-4 items-center overflow-hidden">
      <CustomAvatar
        size="md"
        userName={message.sender_nickname || message.channel_name || "User"}
        profileUrl={message.sender_profile_url}
      />
      <Box
        className="flex-1 py-3"
        style={
          !isLastItem && {
            borderBottomWidth: 0.5,
            borderBottomColor: "#B3B3B3",
          }
        }
      >
        <HStack className="justify-between">
          <Box className="flex-1 pr-2">
            {highlightSearchText({
              text: message.channel_name || message.sender_nickname || "",
              searchQuery: searchQuery || "",
              numberOfLines: 1,
              ellipsizeMode: "tail",
              fontSize: 18,
            })}
          </Box>
          <Text size="md" className="color-[#737373] font-normal">
            {formatDate(message.created_at)}
          </Text>
        </HStack>
        <Box className="w-full flex-1 max-w-[100%]">
          {highlightSearchText({
            text:
              message.message ||
              (message.type === "FILE" && message.filename) ||
              "",
            searchQuery: searchQuery || "",
          })}
        </Box>
      </Box>
    </HStack>
  );
};

const SearchMessageResult = ({
  onPress,
  message,
  searchQuery,
  isLastItem,
}: Props) => {
  return (
    <TouchableOpacity onPress={onPress}>
      <MessagePreview
        message={message}
        searchQuery={searchQuery}
        isLastItem={isLastItem}
      />
    </TouchableOpacity>
  );
};

export default SearchMessageResult;
